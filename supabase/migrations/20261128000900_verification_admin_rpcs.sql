-- =============================================================================
-- Verification workflow and administrative RPCs (ADR 001).
-- Each function: checks caller + permission, validates the transition, writes
-- history + audit + notifications in one transaction.
-- =============================================================================

create function private.require_active_user()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    perform private.fail('UNAUTHENTICATED');
  end if;
  if not public.is_active_user() then
    perform private.fail('ACCOUNT_SUSPENDED');
  end if;
  return v_uid;
end;
$$;

create function private.require_permission(p_permission text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_user();
begin
  if not public.has_permission(p_permission) then
    perform private.fail('FORBIDDEN', p_permission);
  end if;
  return v_uid;
end;
$$;

create function private.require_reason(p_reason text, p_min integer default 5)
returns text
language plpgsql
set search_path = ''
as $$
begin
  if p_reason is null or char_length(btrim(p_reason)) < p_min then
    perform private.fail('REASON_REQUIRED');
  end if;
  return left(btrim(p_reason), 2000);
end;
$$;

-- ---------------------------------------------------------------------------
-- Provider side
-- ---------------------------------------------------------------------------

-- Returns the caller's open application, creating a DRAFT if none exists.
create function public.start_verification_application()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_user();
  v_id uuid;
begin
  if not public.has_role('PROVIDER') then
    perform private.fail('FORBIDDEN');
  end if;
  select id into v_id from public.verification_applications
  where provider_id = v_uid and status in ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'ADDITIONAL_INFORMATION_REQUIRED');
  if v_id is null then
    insert into public.verification_applications (provider_id) values (v_uid) returning id into v_id;
    insert into public.verification_status_history (application_id, provider_id, previous_status, new_status, actor_id)
    values (v_id, v_uid, null, 'DRAFT', v_uid);
  end if;
  return v_id;
end;
$$;

-- Registers a file the server has already validated and stored under {provider}/{application}/.
create function public.register_verification_document(
  p_application_id uuid,
  p_credential_type public.credential_type,
  p_storage_path text,
  p_mime_type text,
  p_size_bytes integer,
  p_sha256 text,
  p_original_filename text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_user();
  v_id uuid;
begin
  if not exists (
    select 1 from public.verification_applications
    where id = p_application_id and provider_id = v_uid and status in ('DRAFT', 'ADDITIONAL_INFORMATION_REQUIRED')
  ) then
    perform private.fail('NOT_FOUND');
  end if;
  if (select count(*) from public.verification_documents where application_id = p_application_id and purged_at is null) >= 8 then
    perform private.fail('TOO_MANY_FILES');
  end if;
  insert into public.verification_documents (
    application_id, provider_id, credential_type, storage_path, mime_type, size_bytes, sha256, original_filename
  ) values (
    p_application_id, v_uid, p_credential_type, p_storage_path, p_mime_type, p_size_bytes, p_sha256,
    left(regexp_replace(coalesce(p_original_filename, ''), '[^A-Za-z0-9._ -]', '_', 'g'), 200)
  ) returning id into v_id;
  return v_id;
end;
$$;

-- Removes a document row from an editable application; returns the storage path for the server to delete.
create function public.remove_verification_document(p_document_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_user();
  v_path text;
begin
  delete from public.verification_documents d
  using public.verification_applications a
  where d.id = p_document_id and a.id = d.application_id and d.provider_id = v_uid
    and a.status in ('DRAFT', 'ADDITIONAL_INFORMATION_REQUIRED')
  returning d.storage_path into v_path;
  if v_path is null then
    perform private.fail('NOT_FOUND');
  end if;
  return v_path;
end;
$$;

create function public.submit_verification_application(p_application_id uuid, p_request_id text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_user();
  v_app public.verification_applications%rowtype;
begin
  select * into v_app from public.verification_applications
  where id = p_application_id and provider_id = v_uid
  for update;
  if not found then
    perform private.fail('NOT_FOUND');
  end if;
  if v_app.status not in ('DRAFT', 'ADDITIONAL_INFORMATION_REQUIRED') then
    perform private.fail('INVALID_TRANSITION');
  end if;
  if v_app.id_document_type is null or v_app.address_local_level_id is null then
    perform private.fail('APPLICATION_INCOMPLETE', 'identity document type and address are required');
  end if;
  if not exists (
    select 1 from public.verification_documents
    where application_id = v_app.id and credential_type = 'IDENTITY' and purged_at is null
  ) then
    perform private.fail('APPLICATION_INCOMPLETE', 'an identity document is required');
  end if;
  if not exists (select 1 from public.provider_profiles where id = v_uid and photo_path is not null) then
    perform private.fail('APPLICATION_INCOMPLETE', 'a profile photo is required');
  end if;

  update public.verification_applications
  set status = 'SUBMITTED', submitted_at = now()
  where id = v_app.id;

  insert into public.verification_status_history (application_id, provider_id, previous_status, new_status, actor_id, request_id)
  values (v_app.id, v_uid, v_app.status, 'SUBMITTED', v_uid, p_request_id);

  update public.provider_profiles set status = 'PENDING_VERIFICATION'
  where id = v_uid and status = 'ONBOARDING';

  perform private.notify(
    v_uid, 'verification.submitted', 'Verification application submitted',
    'Our team will review your application. We will notify you when there is an update.',
    '/provider/verification', jsonb_build_object('application_id', v_app.id)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin side
-- ---------------------------------------------------------------------------

create function public.admin_start_verification_review(p_application_id uuid, p_request_id text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_permission('verification.review');
  v_app public.verification_applications%rowtype;
begin
  select * into v_app from public.verification_applications where id = p_application_id for update;
  if not found then
    perform private.fail('NOT_FOUND');
  end if;
  if v_app.provider_id = v_uid then
    perform private.fail('FORBIDDEN', 'cannot review own application');
  end if;
  if v_app.status <> 'SUBMITTED' then
    perform private.fail('INVALID_TRANSITION');
  end if;

  update public.verification_applications set status = 'UNDER_REVIEW', reviewer_id = v_uid where id = v_app.id;
  insert into public.verification_status_history (application_id, provider_id, previous_status, new_status, actor_id, request_id)
  values (v_app.id, v_app.provider_id, v_app.status, 'UNDER_REVIEW', v_uid, p_request_id);
  perform private.audit('verification.start_review', 'VERIFICATION_APPLICATION', v_app.id::text,
    jsonb_build_object('provider_id', v_app.provider_id), p_request_id);
end;
$$;

create function public.admin_request_verification_information(
  p_application_id uuid,
  p_message text,
  p_request_id text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_permission('verification.review');
  v_msg text := private.require_reason(p_message, 10);
  v_app public.verification_applications%rowtype;
begin
  select * into v_app from public.verification_applications where id = p_application_id for update;
  if not found then
    perform private.fail('NOT_FOUND');
  end if;
  if v_app.provider_id = v_uid then
    perform private.fail('FORBIDDEN', 'cannot review own application');
  end if;
  if v_app.status not in ('SUBMITTED', 'UNDER_REVIEW') then
    perform private.fail('INVALID_TRANSITION');
  end if;

  update public.verification_applications
  set status = 'ADDITIONAL_INFORMATION_REQUIRED', info_request_message = v_msg, reviewer_id = v_uid
  where id = v_app.id;
  insert into public.verification_status_history (application_id, provider_id, previous_status, new_status, actor_id, reason, request_id)
  values (v_app.id, v_app.provider_id, v_app.status, 'ADDITIONAL_INFORMATION_REQUIRED', v_uid, v_msg, p_request_id);
  perform private.audit('verification.request_information', 'VERIFICATION_APPLICATION', v_app.id::text,
    jsonb_build_object('provider_id', v_app.provider_id), p_request_id);
  perform private.notify(
    v_app.provider_id, 'verification.information_required', 'More information needed for your verification',
    v_msg, '/provider/verification', jsonb_build_object('application_id', v_app.id)
  );
end;
$$;

/*
 * Records the decision and the per-credential review results.
 * p_credentials: [{ "type": "IDENTITY", "result": "ACCEPTED", "label": "...", "document_id": "...", "notes": "..." }]
 * APPROVE requires an ACCEPTED IDENTITY credential (platform_settings.verification_rules).
 * Only ACCEPTED credentials become public badges; uploading alone never does.
 */
create function public.admin_decide_verification(
  p_application_id uuid,
  p_decision text,
  p_reason text,
  p_credentials jsonb,
  p_request_id text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_permission('verification.review');
  v_reason text := private.require_reason(p_reason, 5);
  v_app public.verification_applications%rowtype;
  v_new public.verification_status;
  v_item jsonb;
  v_type public.credential_type;
  v_result public.credential_review_result;
  v_label text;
  v_required text[];
begin
  if p_decision not in ('APPROVE', 'REJECT') then
    perform private.fail('VALIDATION_ERROR', 'decision');
  end if;
  if p_credentials is null or jsonb_typeof(p_credentials) <> 'array' then
    perform private.fail('VALIDATION_ERROR', 'credentials');
  end if;

  select * into v_app from public.verification_applications where id = p_application_id for update;
  if not found then
    perform private.fail('NOT_FOUND');
  end if;
  if v_app.provider_id = v_uid then
    perform private.fail('FORBIDDEN', 'cannot review own application');
  end if;
  if v_app.status <> 'UNDER_REVIEW' then
    perform private.fail('INVALID_TRANSITION');
  end if;

  -- Per-credential review records.
  for v_item in select * from jsonb_array_elements(p_credentials) loop
    v_type := (v_item ->> 'type')::public.credential_type;
    v_result := (v_item ->> 'result')::public.credential_review_result;
    v_label := nullif(btrim(coalesce(v_item ->> 'label', '')), '');
    if (v_item ->> 'document_id') is not null and not exists (
      select 1 from public.verification_documents
      where id = (v_item ->> 'document_id')::uuid and application_id = v_app.id
    ) then
      perform private.fail('VALIDATION_ERROR', 'document_id');
    end if;
    insert into public.verification_credential_reviews (
      application_id, credential_type, document_id, result, public_label, notes, reviewed_by
    ) values (
      v_app.id, v_type, (v_item ->> 'document_id')::uuid, v_result, left(v_label, 120),
      left(v_item ->> 'notes', 2000), v_uid
    );
  end loop;

  if p_decision = 'APPROVE' then
    select coalesce(array(select jsonb_array_elements_text(value -> 'required_credentials')), array['IDENTITY'])
    into v_required from public.platform_settings where key = 'verification_rules';
    if exists (
      select 1 from unnest(coalesce(v_required, array['IDENTITY'])) req
      where not exists (
        select 1 from jsonb_array_elements(p_credentials) c
        where c ->> 'type' = req and c ->> 'result' = 'ACCEPTED'
      )
    ) then
      perform private.fail('REQUIRED_CREDENTIAL_NOT_ACCEPTED');
    end if;
    v_new := 'APPROVED';
  else
    v_new := 'REJECTED';
  end if;

  update public.verification_applications
  set status = v_new, decided_at = now(), decided_by = v_uid, decision_reason = v_reason
  where id = v_app.id;

  insert into public.verification_status_history (application_id, provider_id, previous_status, new_status, actor_id, reason, request_id)
  values (v_app.id, v_app.provider_id, v_app.status, v_new, v_uid, v_reason, p_request_id);

  if v_new = 'APPROVED' then
    -- Replace previously active badges with the outcome of this review.
    update public.provider_credentials
    set revoked_at = now(), revoked_reason = 'Superseded by a newer verification review'
    where provider_id = v_app.provider_id and revoked_at is null;

    insert into public.provider_credentials (provider_id, credential_type, label, verification_application_id)
    select distinct on (c ->> 'type', coalesce(nullif(btrim(c ->> 'label'), ''), ''))
      v_app.provider_id,
      (c ->> 'type')::public.credential_type,
      coalesce(nullif(left(btrim(c ->> 'label'), 120), ''),
        case c ->> 'type'
          when 'IDENTITY' then 'Identity document reviewed'
          when 'QUALIFICATION' then 'Qualification reviewed'
          when 'ADDRESS' then 'Address reviewed'
          when 'REFERENCE' then 'Reference checked'
          else 'Credential reviewed'
        end),
      v_app.id
    from jsonb_array_elements(p_credentials) c
    where c ->> 'result' = 'ACCEPTED';

    update public.provider_profiles
    set status = case when status = 'SUSPENDED' then status else 'ACTIVE' end,
        approved_at = coalesce(approved_at, now())
    where id = v_app.provider_id;
  else
    update public.provider_profiles
    set status = 'ONBOARDING'
    where id = v_app.provider_id and status = 'PENDING_VERIFICATION';
  end if;

  perform private.audit(
    case when v_new = 'APPROVED' then 'verification.approve' else 'verification.reject' end,
    'VERIFICATION_APPLICATION', v_app.id::text,
    jsonb_build_object('provider_id', v_app.provider_id, 'reason', v_reason,
      'credentials', (select jsonb_agg(jsonb_build_object('type', c ->> 'type', 'result', c ->> 'result'))
                      from jsonb_array_elements(p_credentials) c)),
    p_request_id
  );

  perform private.notify(
    v_app.provider_id,
    case when v_new = 'APPROVED' then 'verification.approved' else 'verification.rejected' end,
    case when v_new = 'APPROVED' then 'Your verification was approved' else 'Your verification was not approved' end,
    v_reason, '/provider/verification', jsonb_build_object('application_id', v_app.id)
  );
end;
$$;

/*
 * Authorises and audits access to a private verification document. Returns
 * the storage path only to callers with verification.review AND documents.view;
 * the server then issues a 60-second signed URL.
 */
create function public.record_document_access(p_document_id uuid, p_request_id text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_permission('verification.review');
  v_doc public.verification_documents%rowtype;
begin
  if not public.has_permission('documents.view') then
    perform private.fail('FORBIDDEN', 'documents.view');
  end if;
  select * into v_doc from public.verification_documents where id = p_document_id;
  if not found or v_doc.purged_at is not null then
    perform private.fail('NOT_FOUND');
  end if;
  if v_doc.provider_id = v_uid then
    perform private.fail('FORBIDDEN');
  end if;
  perform private.audit('documents.view', 'VERIFICATION_DOCUMENT', v_doc.id::text,
    jsonb_build_object('application_id', v_doc.application_id, 'provider_id', v_doc.provider_id,
                       'credential_type', v_doc.credential_type), p_request_id);
  return v_doc.storage_path;
end;
$$;

-- ---------------------------------------------------------------------------
-- Accounts, roles, settings
-- ---------------------------------------------------------------------------

/*
 * Suspend or reactivate an account. Requires customers.manage / providers.manage
 * depending on the target; staff targets require admins.manage. The server also
 * revokes the user's sessions (auth.admin.signOut); the database blocks
 * protected actions immediately through is_active_user().
 */
create function public.admin_set_account_status(
  p_user_id uuid,
  p_status public.account_status,
  p_reason text,
  p_request_id text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_user();
  v_reason text := private.require_reason(p_reason, 10);
  v_prev public.account_status;
  v_is_provider boolean;
  v_is_staff boolean;
begin
  if p_status not in ('ACTIVE', 'SUSPENDED') then
    perform private.fail('VALIDATION_ERROR', 'status');
  end if;
  if p_user_id = v_uid then
    perform private.fail('FORBIDDEN', 'cannot change own status');
  end if;

  select status into v_prev from public.profiles where id = p_user_id for update;
  if not found then
    perform private.fail('NOT_FOUND');
  end if;

  v_is_provider := exists (select 1 from public.user_roles where user_id = p_user_id and role = 'PROVIDER');
  v_is_staff := exists (select 1 from public.user_roles where user_id = p_user_id and role in ('MODERATOR', 'ADMIN', 'SUPER_ADMIN'));

  if v_is_staff then
    perform private.require_permission('admins.manage');
  elsif v_is_provider then
    perform private.require_permission('providers.manage');
  else
    perform private.require_permission('customers.manage');
  end if;

  if v_prev = p_status then
    return;
  end if;
  if v_prev not in ('ACTIVE', 'SUSPENDED') then
    perform private.fail('INVALID_TRANSITION');
  end if;

  update public.profiles set status = p_status, status_reason = v_reason, status_changed_at = now()
  where id = p_user_id;

  if v_is_provider then
    update public.provider_profiles
    set status = case
      when p_status = 'SUSPENDED' then 'SUSPENDED'::public.provider_status
      when exists (select 1 from public.provider_credentials pc
                   where pc.provider_id = p_user_id and pc.credential_type = 'IDENTITY' and pc.revoked_at is null)
        then 'ACTIVE'::public.provider_status
      else 'ONBOARDING'::public.provider_status
    end
    where id = p_user_id;
  end if;

  perform private.audit(
    case when p_status = 'SUSPENDED' then 'accounts.suspend' else 'accounts.reactivate' end,
    case when v_is_staff then 'STAFF' when v_is_provider then 'PROVIDER' else 'CUSTOMER' end,
    p_user_id::text, jsonb_build_object('reason', v_reason, 'previous_status', v_prev), p_request_id
  );
  perform private.notify(
    p_user_id, 'account.status_changed',
    case when p_status = 'SUSPENDED' then 'Your account has been suspended' else 'Your account has been reactivated' end,
    v_reason, '/', '{}'::jsonb
  );
end;
$$;

/*
 * Grant or revoke a staff role. SUPER_ADMIN (with AAL2) only.
 * Cannot modify own roles, cannot remove the last SUPER_ADMIN, and staff
 * accounts cannot also be providers (decision D-10).
 */
create function public.admin_set_role(
  p_user_id uuid,
  p_role public.app_role,
  p_grant boolean,
  p_reason text,
  p_request_id text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_permission('admins.manage');
  v_reason text := private.require_reason(p_reason, 10);
begin
  if not public.has_role('SUPER_ADMIN') then
    perform private.fail('FORBIDDEN', 'super admin required');
  end if;
  if p_role not in ('MODERATOR', 'ADMIN', 'SUPER_ADMIN') then
    perform private.fail('VALIDATION_ERROR', 'only staff roles can be changed');
  end if;
  if p_user_id = v_uid then
    perform private.fail('FORBIDDEN', 'cannot change own roles');
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    perform private.fail('NOT_FOUND');
  end if;

  -- Serialise role changes so the last-super-admin check cannot race.
  perform pg_advisory_xact_lock(hashtext('sewaconnect.admin_set_role'));

  if p_grant then
    if exists (select 1 from public.user_roles where user_id = p_user_id and role = 'PROVIDER') then
      perform private.fail('STAFF_CANNOT_BE_PROVIDER');
    end if;
    if not exists (select 1 from public.profiles where id = p_user_id and status = 'ACTIVE') then
      perform private.fail('INVALID_TRANSITION', 'account is not active');
    end if;
    insert into public.user_roles (user_id, role, granted_by) values (p_user_id, p_role, v_uid)
    on conflict do nothing;
    if not found then
      return;
    end if;
  else
    if p_role = 'SUPER_ADMIN' and (select count(*) from public.user_roles where role = 'SUPER_ADMIN') <= 1 then
      perform private.fail('LAST_SUPER_ADMIN');
    end if;
    delete from public.user_roles where user_id = p_user_id and role = p_role;
    if not found then
      return;
    end if;
  end if;

  insert into public.role_change_history (user_id, role, action, actor_id, reason, request_id)
  values (p_user_id, p_role, case when p_grant then 'GRANT' else 'REVOKE' end, v_uid, v_reason, p_request_id);
  perform private.audit(
    case when p_grant then 'admins.grant_role' else 'admins.revoke_role' end,
    'USER', p_user_id::text, jsonb_build_object('role', p_role, 'reason', v_reason), p_request_id
  );
end;
$$;

-- Validated and audited settings change. Value shape is validated in the app (Zod) and by key here.
create function public.admin_update_setting(
  p_key text,
  p_value jsonb,
  p_reason text,
  p_request_id text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_permission('settings.manage');
  v_reason text := private.require_reason(p_reason, 5);
  v_old jsonb;
begin
  if p_value is null or jsonb_typeof(p_value) <> 'object' then
    perform private.fail('VALIDATION_ERROR', 'value');
  end if;
  select value into v_old from public.platform_settings where key = p_key for update;
  if not found then
    perform private.fail('NOT_FOUND');
  end if;
  update public.platform_settings set value = p_value, updated_by = v_uid, updated_at = now() where key = p_key;
  perform private.audit('settings.update', 'SETTING', p_key,
    jsonb_build_object('previous', v_old, 'new', p_value, 'reason', v_reason), p_request_id);
end;
$$;

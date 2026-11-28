-- =============================================================================
-- Row-level security and privileges (ADR 002: deny by default).
--
-- 1. RLS is enabled on every table in `public`.
-- 2. All privileges are revoked from anon/authenticated, then granted back
--    table by table (and column by column for updates).
-- 3. Policies decide which rows. State changes go through SECURITY DEFINER RPCs.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 0. Baseline: revoke everything, enable RLS everywhere
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

do $$
declare
  t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end;
$$;

-- The service role (server-only key) bypasses RLS; it still needs privileges.
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- ---------------------------------------------------------------------------
-- 1. Storage-path ownership guards (users can only point at their own folders)
-- ---------------------------------------------------------------------------
alter table public.profiles add constraint profiles_avatar_path_owner
  check (avatar_path is null or avatar_path like 'avatars/' || id::text || '/%');
alter table public.provider_profiles add constraint provider_profiles_photo_path_owner
  check (photo_path is null or photo_path like 'providers/' || id::text || '/%');
alter table public.service_media add constraint service_media_path_owner
  check (storage_path like 'portfolio/' || provider_id::text || '/%');

-- ---------------------------------------------------------------------------
-- 2. Functions callable by signed-in users
-- ---------------------------------------------------------------------------
grant execute on function
  public.is_active_user(),
  public.has_role(public.app_role),
  public.is_staff(),
  public.has_permission(text),
  public.my_permissions(),
  public.my_roles(),
  public.start_verification_application(),
  public.register_verification_document(uuid, public.credential_type, text, text, integer, text, text),
  public.remove_verification_document(uuid),
  public.submit_verification_application(uuid, text),
  public.admin_start_verification_review(uuid, text),
  public.admin_request_verification_information(uuid, text, text),
  public.admin_decide_verification(uuid, text, text, jsonb, text),
  public.record_document_access(uuid, text),
  public.admin_set_account_status(uuid, public.account_status, text, text),
  public.admin_set_role(uuid, public.app_role, boolean, text, text),
  public.admin_update_setting(text, jsonb, text, text),
  public.create_booking_request(uuid, text, text, text, integer, smallint, text, text, text, timestamptz, timestamptz, text),
  public.booking_transition(uuid, text, text, jsonb, integer, text),
  public.propose_booking_quote(uuid, numeric, text),
  public.respond_booking_quote(uuid, boolean),
  public.post_booking_message(uuid, text, text)
to authenticated;

-- Public read policies call these; for anonymous callers they simply return false.
grant execute on function public.is_active_user(), public.has_role(public.app_role), public.is_staff(),
  public.has_permission(text) to anon;

-- Re-assert: hook and bootstrap are not callable by users.
revoke execute on function public.custom_access_token_hook(jsonb) from public, anon, authenticated;
revoke execute on function public.bootstrap_super_admin(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Locations (public reference data; staff-managed)
-- ---------------------------------------------------------------------------
grant select on public.provinces, public.districts, public.local_levels, public.wards, public.location_aliases
  to anon, authenticated;
grant insert, update on public.local_levels, public.wards, public.location_aliases to authenticated;

create policy provinces_read on public.provinces for select to anon, authenticated using (true);
create policy districts_read on public.districts for select to anon, authenticated using (true);
create policy local_levels_read on public.local_levels for select to anon, authenticated
  using (is_active or public.has_permission('locations.manage'));
create policy local_levels_write on public.local_levels for insert to authenticated
  with check (public.has_permission('locations.manage'));
create policy local_levels_update on public.local_levels for update to authenticated
  using (public.has_permission('locations.manage')) with check (public.has_permission('locations.manage'));
create policy wards_read on public.wards for select to anon, authenticated using (true);
create policy wards_write on public.wards for insert to authenticated with check (public.has_permission('locations.manage'));
create policy wards_update on public.wards for update to authenticated
  using (public.has_permission('locations.manage')) with check (public.has_permission('locations.manage'));
create policy location_aliases_read on public.location_aliases for select to anon, authenticated using (true);
create policy location_aliases_write on public.location_aliases for insert to authenticated
  with check (public.has_permission('locations.manage'));
create policy location_aliases_update on public.location_aliases for update to authenticated
  using (public.has_permission('locations.manage')) with check (public.has_permission('locations.manage'));

-- ---------------------------------------------------------------------------
-- 4. Categories
-- ---------------------------------------------------------------------------
grant select on public.service_categories to anon, authenticated;
grant insert (parent_id, slug, name_en, name_ne, description, icon, image_path, sort_order, is_active)
  on public.service_categories to authenticated;
grant update (parent_id, slug, name_en, name_ne, description, icon, image_path, sort_order, is_active, deleted_at)
  on public.service_categories to authenticated;

create policy service_categories_read on public.service_categories for select to anon, authenticated
  using ((is_active and deleted_at is null) or public.has_permission('categories.manage'));
create policy service_categories_insert on public.service_categories for insert to authenticated
  with check (public.has_permission('categories.manage'));
create policy service_categories_update on public.service_categories for update to authenticated
  using (public.has_permission('categories.manage')) with check (public.has_permission('categories.manage'));

-- ---------------------------------------------------------------------------
-- 5. Identity and access
-- ---------------------------------------------------------------------------
grant select on public.profiles to authenticated;
-- Users may change only these columns of their own profile. Never role, status or email.
grant update (full_name, display_name, phone, avatar_path, local_level_id, preferred_locale)
  on public.profiles to authenticated;

create policy profiles_read on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or public.has_permission('customers.read')
    or public.has_permission('providers.read')
  );
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = (select auth.uid()) and public.is_active_user())
  with check (id = (select auth.uid()));
create policy profiles_auth_admin on public.profiles for select to supabase_auth_admin using (true);

grant select on public.user_roles to authenticated;
create policy user_roles_read on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or public.has_permission('admins.manage'));
create policy user_roles_auth_admin on public.user_roles for select to supabase_auth_admin using (true);

grant select on public.role_change_history, public.staff_invitations to authenticated;
create policy role_change_history_read on public.role_change_history for select to authenticated
  using (public.has_permission('admins.manage'));
create policy staff_invitations_read on public.staff_invitations for select to authenticated
  using (public.has_permission('admins.manage'));

grant select on public.admin_permissions, public.admin_role_permissions to authenticated;
create policy admin_permissions_read on public.admin_permissions for select to authenticated using (public.is_staff());
create policy admin_role_permissions_read on public.admin_role_permissions for select to authenticated using (public.is_staff());

-- ---------------------------------------------------------------------------
-- 6. Providers (public projection + owner editing)
-- ---------------------------------------------------------------------------
grant select on public.provider_profiles to anon, authenticated;
grant update (public_name, business_name, headline, bio, photo_path, years_experience, languages,
              primary_category_id, base_local_level_id, onboarding_step, accepting_bookings, contact_preferences)
  on public.provider_profiles to authenticated;

create policy provider_profiles_public_read on public.provider_profiles for select to anon, authenticated
  using (status = 'ACTIVE');
create policy provider_profiles_owner_read on public.provider_profiles for select to authenticated
  using (id = (select auth.uid()) or public.has_permission('providers.read'));
create policy provider_profiles_owner_update on public.provider_profiles for update to authenticated
  using (id = (select auth.uid()) and public.is_active_user())
  with check (id = (select auth.uid()));

-- Helper predicate used by child-table policies.
create function private.provider_is_public(p_provider_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.provider_profiles where id = p_provider_id and status = 'ACTIVE');
$$;
grant usage on schema private to anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.provider_is_public(uuid) to anon, authenticated;

create function private.is_active_provider_owner(p_provider_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_provider_id = auth.uid() and public.is_active_user() and public.has_role('PROVIDER');
$$;
grant execute on function private.is_active_provider_owner(uuid) to authenticated;

-- provider_experience, provider_service_areas, provider_availability: public when provider is public; owner CRUD.
grant select on public.provider_experience, public.provider_service_areas, public.provider_availability to anon, authenticated;
grant insert, update, delete on public.provider_experience, public.provider_service_areas, public.provider_availability to authenticated;

create policy provider_experience_read on public.provider_experience for select to anon, authenticated
  using (private.provider_is_public(provider_id) or provider_id = (select auth.uid()) or public.has_permission('providers.read'));
create policy provider_experience_write on public.provider_experience for all to authenticated
  using (private.is_active_provider_owner(provider_id)) with check (private.is_active_provider_owner(provider_id));

create policy provider_service_areas_read on public.provider_service_areas for select to anon, authenticated
  using (private.provider_is_public(provider_id) or provider_id = (select auth.uid()) or public.has_permission('providers.read'));
create policy provider_service_areas_write on public.provider_service_areas for all to authenticated
  using (private.is_active_provider_owner(provider_id)) with check (private.is_active_provider_owner(provider_id));

create policy provider_availability_read on public.provider_availability for select to anon, authenticated
  using (private.provider_is_public(provider_id) or provider_id = (select auth.uid()) or public.has_permission('providers.read'));
create policy provider_availability_write on public.provider_availability for all to authenticated
  using (private.is_active_provider_owner(provider_id)) with check (private.is_active_provider_owner(provider_id));

-- Leave periods are private (reasons may be personal).
grant select, insert, update, delete on public.provider_unavailable_periods to authenticated;
create policy provider_unavailable_read on public.provider_unavailable_periods for select to authenticated
  using (provider_id = (select auth.uid()) or public.has_permission('providers.read'));
create policy provider_unavailable_write on public.provider_unavailable_periods for all to authenticated
  using (private.is_active_provider_owner(provider_id)) with check (private.is_active_provider_owner(provider_id));

-- Services: owners edit content; moderation columns are staff-only via RPC.
grant select on public.provider_services to anon, authenticated;
grant insert (provider_id, category_id, title, description, pricing_type, price_amount, price_unit, is_active)
  on public.provider_services to authenticated;
grant update (category_id, title, description, pricing_type, price_amount, price_unit, is_active, deleted_at)
  on public.provider_services to authenticated;

create policy provider_services_public_read on public.provider_services for select to anon, authenticated
  using (is_active and deleted_at is null and moderation_status = 'ACTIVE' and private.provider_is_public(provider_id));
create policy provider_services_owner_read on public.provider_services for select to authenticated
  using (provider_id = (select auth.uid()) or public.has_permission('services.manage') or public.has_permission('providers.read'));
create policy provider_services_owner_insert on public.provider_services for insert to authenticated
  with check (
    private.is_active_provider_owner(provider_id)
    and exists (select 1 from public.service_categories c where c.id = category_id and c.is_active and c.deleted_at is null)
  );
create policy provider_services_owner_update on public.provider_services for update to authenticated
  using (private.is_active_provider_owner(provider_id))
  with check (
    private.is_active_provider_owner(provider_id)
    and exists (select 1 from public.service_categories c where c.id = category_id and c.is_active and c.deleted_at is null)
  );

grant select on public.service_media to anon, authenticated;
grant insert (provider_id, provider_service_id, storage_path, caption, sort_order) on public.service_media to authenticated;
grant update (provider_service_id, caption, sort_order) on public.service_media to authenticated;
grant delete on public.service_media to authenticated;
create policy service_media_public_read on public.service_media for select to anon, authenticated
  using (moderation_status = 'ACTIVE' and private.provider_is_public(provider_id));
create policy service_media_owner_read on public.service_media for select to authenticated
  using (provider_id = (select auth.uid()) or public.has_permission('services.manage'));
create policy service_media_owner_write on public.service_media for insert to authenticated
  with check (private.is_active_provider_owner(provider_id));
create policy service_media_owner_update on public.service_media for update to authenticated
  using (private.is_active_provider_owner(provider_id)) with check (private.is_active_provider_owner(provider_id));
create policy service_media_owner_delete on public.service_media for delete to authenticated
  using (private.is_active_provider_owner(provider_id));

grant select on public.provider_credentials to anon, authenticated;
create policy provider_credentials_public_read on public.provider_credentials for select to anon, authenticated
  using (revoked_at is null and private.provider_is_public(provider_id));
create policy provider_credentials_owner_read on public.provider_credentials for select to authenticated
  using (provider_id = (select auth.uid()) or public.has_permission('providers.read'));

-- ---------------------------------------------------------------------------
-- 7. Verification (owner + verification reviewers only)
-- ---------------------------------------------------------------------------
grant select on public.verification_applications to authenticated;
grant update (id_document_type, id_number_last4, address_local_level_id, address_ward, address_tole,
              qualifications_summary, references_summary, provider_response)
  on public.verification_applications to authenticated;
create policy verification_applications_read on public.verification_applications for select to authenticated
  using (provider_id = (select auth.uid()) or public.has_permission('verification.review'));
create policy verification_applications_owner_update on public.verification_applications for update to authenticated
  using (
    provider_id = (select auth.uid()) and public.is_active_user()
    and status in ('DRAFT', 'ADDITIONAL_INFORMATION_REQUIRED')
  )
  with check (provider_id = (select auth.uid()) and status in ('DRAFT', 'ADDITIONAL_INFORMATION_REQUIRED'));

grant select on public.verification_documents, public.verification_status_history to authenticated;
create policy verification_documents_read on public.verification_documents for select to authenticated
  using (provider_id = (select auth.uid()) or public.has_permission('verification.review'));
create policy verification_status_history_read on public.verification_status_history for select to authenticated
  using (provider_id = (select auth.uid()) or public.has_permission('verification.review'));

-- Reviewer notes are internal.
grant select on public.verification_credential_reviews to authenticated;
create policy verification_credential_reviews_read on public.verification_credential_reviews for select to authenticated
  using (public.has_permission('verification.review'));

-- ---------------------------------------------------------------------------
-- 8. Customers
-- ---------------------------------------------------------------------------
grant select on public.customer_profiles to authenticated;
create policy customer_profiles_read on public.customer_profiles for select to authenticated
  using (id = (select auth.uid()) or public.has_permission('customers.read'));

grant select, insert, update, delete on public.customer_addresses to authenticated;
create policy customer_addresses_read on public.customer_addresses for select to authenticated
  using (customer_id = (select auth.uid()) or public.has_permission('customers.read'));
create policy customer_addresses_write on public.customer_addresses for all to authenticated
  using (customer_id = (select auth.uid()) and public.is_active_user())
  with check (customer_id = (select auth.uid()) and public.is_active_user());

-- ---------------------------------------------------------------------------
-- 9. Bookings (read-only for clients; all writes via RPC)
-- ---------------------------------------------------------------------------
create function private.is_booking_party(p_booking_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.bookings b
    where b.id = p_booking_id and (select auth.uid()) in (b.customer_id, b.provider_id)
  );
$$;
grant execute on function private.is_booking_party(uuid) to authenticated;

grant select on public.bookings, public.booking_private_details, public.booking_status_history,
  public.booking_attachments, public.booking_quotes, public.booking_reschedule_requests,
  public.booking_messages, public.booking_transitions to authenticated;

create policy bookings_read on public.bookings for select to authenticated
  using (
    customer_id = (select auth.uid()) or provider_id = (select auth.uid())
    or public.has_permission('bookings.read')
  );
-- Exact address and phone: customer always; provider only once the booking is accepted.
create policy booking_private_details_read on public.booking_private_details for select to authenticated
  using (
    exists (
      select 1 from public.bookings b
      where b.id = booking_id
        and (
          b.customer_id = (select auth.uid())
          or (b.provider_id = (select auth.uid())
              and b.status in ('ACCEPTED', 'RESCHEDULE_REQUESTED', 'IN_PROGRESS', 'COMPLETION_PENDING', 'COMPLETED', 'DISPUTED'))
        )
    )
    or public.has_permission('bookings.read')
  );
create policy booking_status_history_read on public.booking_status_history for select to authenticated
  using (private.is_booking_party(booking_id) or public.has_permission('bookings.read'));
create policy booking_attachments_read on public.booking_attachments for select to authenticated
  using (private.is_booking_party(booking_id) or public.has_permission('bookings.read'));
create policy booking_quotes_read on public.booking_quotes for select to authenticated
  using (private.is_booking_party(booking_id) or public.has_permission('bookings.read'));
create policy booking_reschedule_requests_read on public.booking_reschedule_requests for select to authenticated
  using (private.is_booking_party(booking_id) or public.has_permission('bookings.read'));
create policy booking_messages_read on public.booking_messages for select to authenticated
  using (private.is_booking_party(booking_id) or public.has_permission('bookings.read'));
create policy booking_transitions_read on public.booking_transitions for select to authenticated using (true);

-- ---------------------------------------------------------------------------
-- 10. Reviews
-- ---------------------------------------------------------------------------
grant select on public.reviews, public.review_media to anon, authenticated;
grant select on public.review_reports, public.review_moderation_history to authenticated;
create policy reviews_public_read on public.reviews for select to anon, authenticated
  using (moderation_status = 'ACTIVE');
create policy reviews_party_read on public.reviews for select to authenticated
  using (customer_id = (select auth.uid()) or provider_id = (select auth.uid()) or public.has_permission('reviews.manage'));
create policy review_media_public_read on public.review_media for select to anon, authenticated
  using (
    moderation_status = 'ACTIVE'
    and exists (select 1 from public.reviews r where r.id = review_id and r.moderation_status = 'ACTIVE')
  );
create policy review_reports_read on public.review_reports for select to authenticated
  using (reporter_id = (select auth.uid()) or public.has_permission('reviews.manage'));
create policy review_moderation_history_read on public.review_moderation_history for select to authenticated
  using (public.has_permission('reviews.manage'));

-- ---------------------------------------------------------------------------
-- 11. Complaints
-- ---------------------------------------------------------------------------
grant select on public.complaints, public.complaint_messages, public.complaint_attachments, public.complaint_history
  to authenticated;
create policy complaints_read on public.complaints for select to authenticated
  using (reporter_id = (select auth.uid()) or public.has_permission('complaints.manage'));
create policy complaint_messages_read on public.complaint_messages for select to authenticated
  using (
    public.has_permission('complaints.manage')
    or (visibility = 'PARTIES'
        and exists (select 1 from public.complaints c where c.id = complaint_id and c.reporter_id = (select auth.uid())))
  );
create policy complaint_attachments_read on public.complaint_attachments for select to authenticated
  using (
    public.has_permission('complaints.manage')
    or exists (select 1 from public.complaints c where c.id = complaint_id and c.reporter_id = (select auth.uid()))
  );
create policy complaint_history_read on public.complaint_history for select to authenticated
  using (public.has_permission('complaints.manage'));

-- ---------------------------------------------------------------------------
-- 12. Finance
-- ---------------------------------------------------------------------------
grant select on public.payments, public.refunds, public.payment_status_history,
  public.provider_subscriptions, public.commission_records to authenticated;
create policy payments_read on public.payments for select to authenticated
  using (
    payer_id = (select auth.uid())
    or exists (select 1 from public.bookings b where b.id = booking_id and b.provider_id = (select auth.uid()))
    or public.has_permission('payments.read')
  );
create policy refunds_read on public.refunds for select to authenticated
  using (
    public.has_permission('payments.read')
    or exists (select 1 from public.payments p where p.id = payment_id and p.payer_id = (select auth.uid()))
  );
create policy payment_status_history_read on public.payment_status_history for select to authenticated
  using (public.has_permission('payments.read'));
create policy provider_subscriptions_read on public.provider_subscriptions for select to authenticated
  using (provider_id = (select auth.uid()) or public.has_permission('payments.read'));
create policy commission_records_read on public.commission_records for select to authenticated
  using (public.has_permission('payments.read'));

-- ---------------------------------------------------------------------------
-- 13. Administration
-- ---------------------------------------------------------------------------
grant select on public.admin_audit_logs, public.admin_notes to authenticated;
create policy admin_audit_logs_read on public.admin_audit_logs for select to authenticated
  using (public.has_permission('audit_logs.read'));
create policy admin_notes_read on public.admin_notes for select to authenticated
  using (
    (target_type = 'CUSTOMER' and public.has_permission('customers.read'))
    or (target_type = 'PROVIDER' and public.has_permission('providers.read'))
    or (target_type = 'BOOKING' and public.has_permission('bookings.read'))
    or (target_type = 'COMPLAINT' and public.has_permission('complaints.manage'))
  );

grant select on public.platform_settings to anon, authenticated;
create policy platform_settings_public_read on public.platform_settings for select to anon, authenticated
  using (is_public or public.has_permission('settings.manage'));

grant select on public.legal_documents to anon, authenticated;
create policy legal_documents_read on public.legal_documents for select to anon, authenticated
  using (published_at is not null or public.has_permission('settings.manage'));

grant select on public.promotional_campaigns to anon, authenticated;
create policy promotional_campaigns_read on public.promotional_campaigns for select to anon, authenticated
  using ((is_active and now() between starts_at and ends_at) or public.has_permission('promotions.manage'));

grant select on public.contact_messages to authenticated;
create policy contact_messages_read on public.contact_messages for select to authenticated
  using (public.has_permission('customers.read'));

-- ---------------------------------------------------------------------------
-- 14. Notifications
-- ---------------------------------------------------------------------------
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy notifications_read on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy notifications_mark_read on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.notification_preferences to authenticated;
create policy notification_preferences_own on public.notification_preferences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select on public.announcements to authenticated;
create policy announcements_read on public.announcements for select to authenticated
  using (
    (published_at is not null and now() >= starts_at and (ends_at is null or now() < ends_at)
     and (audience = 'ALL'
          or (audience = 'CUSTOMERS' and public.has_role('CUSTOMER'))
          or (audience = 'PROVIDERS' and public.has_role('PROVIDER'))))
    or public.has_permission('notifications.manage')
  );

-- notification_outbox: no client access at all (service role worker only).

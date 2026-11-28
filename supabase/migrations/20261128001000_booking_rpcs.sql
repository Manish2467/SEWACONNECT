-- =============================================================================
-- Booking engine RPCs. The only way to create bookings or change their status.
-- =============================================================================

create function private.booking_rule(p_key text, p_default integer)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select (value ->> p_key)::integer from public.platform_settings where key = 'booking_rules'), p_default);
$$;

-- True when the slot lies on one local day inside one of the provider's weekly windows.
create function private.slot_fits_availability(p_provider_id uuid, p_slot tstzrange)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with local as (
    select (lower(p_slot) at time zone 'Asia/Kathmandu') as s,
           (upper(p_slot) at time zone 'Asia/Kathmandu') as e
  )
  select exists (
    select 1
    from public.provider_availability a, local
    where a.provider_id = p_provider_id
      and a.day_of_week = extract(dow from local.s)::smallint
      and local.s::date = local.e::date
      and local.s::time >= a.start_time
      and local.e::time <= a.end_time
  );
$$;

create function private.slot_is_unavailable(p_provider_id uuid, p_slot tstzrange)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.provider_unavailable_periods u
    where u.provider_id = p_provider_id and u.period && p_slot
  );
$$;

-- Validates a proposed time slot against platform rules and the provider's schedule.
create function private.validate_slot(p_provider_id uuid, p_slot tstzrange)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_slot is null or isempty(p_slot) or lower(p_slot) is null or upper(p_slot) is null then
    perform private.fail('VALIDATION_ERROR', 'slot');
  end if;
  if lower(p_slot) < now() + make_interval(mins => private.booking_rule('min_lead_minutes', 60)) then
    perform private.fail('SLOT_TOO_SOON');
  end if;
  if lower(p_slot) > now() + make_interval(days => private.booking_rule('max_advance_days', 90)) then
    perform private.fail('SLOT_TOO_FAR');
  end if;
  if upper(p_slot) - lower(p_slot) > make_interval(hours => private.booking_rule('max_slot_hours', 12)) then
    perform private.fail('SLOT_TOO_LONG');
  end if;
  if not private.slot_fits_availability(p_provider_id, p_slot) then
    perform private.fail('OUTSIDE_AVAILABILITY');
  end if;
  if private.slot_is_unavailable(p_provider_id, p_slot) then
    perform private.fail('PROVIDER_UNAVAILABLE');
  end if;
end;
$$;

create function private.provider_is_bookable(p_provider_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.provider_profiles pp
    join public.profiles p on p.id = pp.id
    where pp.id = p_provider_id
      and pp.status = 'ACTIVE'
      and pp.accepting_bookings
      and p.status = 'ACTIVE'
  );
$$;

/*
 * Customer submits a booking REQUEST (never auto-confirmed, business rule 5).
 */
create function public.create_booking_request(
  p_provider_service_id uuid,
  p_description text,
  p_problem_details text,
  p_special_instructions text,
  p_local_level_id integer,
  p_ward smallint,
  p_address_line text,
  p_landmark text,
  p_contact_phone text,
  p_slot_start timestamptz,
  p_slot_end timestamptz,
  p_request_id text default null
)
returns table (booking_id uuid, booking_reference text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_user();
  v_service public.provider_services%rowtype;
  v_slot tstzrange;
  v_id uuid;
  v_ref text;
  v_attempt integer := 0;
begin
  if not exists (select 1 from public.customer_profiles where id = v_uid) then
    perform private.fail('FORBIDDEN', 'customer account required');
  end if;

  select * into v_service from public.provider_services
  where id = p_provider_service_id and is_active and deleted_at is null and moderation_status = 'ACTIVE';
  if not found then
    perform private.fail('NOT_FOUND', 'service');
  end if;
  if v_service.provider_id = v_uid then
    perform private.fail('BUSINESS_RULE', 'cannot book yourself');
  end if;
  if not private.provider_is_bookable(v_service.provider_id) then
    perform private.fail('PROVIDER_NOT_BOOKABLE');
  end if;
  if not exists (
    select 1 from public.provider_service_areas
    where provider_id = v_service.provider_id and local_level_id = p_local_level_id
  ) then
    perform private.fail('OUTSIDE_SERVICE_AREA');
  end if;

  if p_slot_start is null or p_slot_end is null or p_slot_end <= p_slot_start then
    perform private.fail('VALIDATION_ERROR', 'slot');
  end if;
  v_slot := tstzrange(p_slot_start, p_slot_end, '[)');
  perform private.validate_slot(v_service.provider_id, v_slot);

  if (select count(*) from public.bookings where customer_id = v_uid and status = 'PENDING')
     >= private.booking_rule('max_open_requests_per_customer', 5) then
    perform private.fail('TOO_MANY_OPEN_REQUESTS');
  end if;

  loop
    v_attempt := v_attempt + 1;
    v_ref := private.generate_reference('SC');
    begin
      insert into public.bookings (
        reference, customer_id, provider_id, provider_service_id, category_id, description, problem_details,
        special_instructions, local_level_id, ward, requested_slot
      ) values (
        v_ref, v_uid, v_service.provider_id, v_service.id, v_service.category_id, btrim(p_description),
        nullif(btrim(p_problem_details), ''), nullif(btrim(p_special_instructions), ''), p_local_level_id,
        p_ward, v_slot
      ) returning id into v_id;
      exit;
    exception when unique_violation then
      if v_attempt >= 5 then
        raise;
      end if;
    end;
  end loop;

  insert into public.booking_private_details (booking_id, address_line, landmark, contact_phone)
  values (v_id, btrim(p_address_line), nullif(btrim(p_landmark), ''), p_contact_phone);

  insert into public.booking_status_history (booking_id, from_status, to_status, action, actor_id, actor_type, request_id)
  values (v_id, null, 'PENDING', 'CREATE', v_uid, 'CUSTOMER', p_request_id);

  perform private.notify(v_service.provider_id, 'booking.request_received', 'New booking request',
    'You have a new booking request (' || v_ref || '). Review and accept or decline it.',
    '/provider/bookings/' || v_id, jsonb_build_object('booking_id', v_id, 'reference', v_ref));
  perform private.notify(v_uid, 'booking.created', 'Booking request sent',
    'Your request ' || v_ref || ' was sent. It is not confirmed until the professional accepts it.',
    '/customer/bookings/' || v_id, jsonb_build_object('booking_id', v_id, 'reference', v_ref));

  booking_id := v_id;
  booking_reference := v_ref;
  return next;
end;
$$;

/*
 * Single entry point for every booking status change (ADR 001, §11).
 * p_payload keys: slot_start, slot_end (REQUEST_RESCHEDULE).
 * p_expected_version: optional optimistic-concurrency check from the UI.
 */
create function public.booking_transition(
  p_booking_id uuid,
  p_action text,
  p_reason text default null,
  p_payload jsonb default '{}'::jsonb,
  p_expected_version integer default null,
  p_request_id text default null
)
returns public.booking_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_user();
  v_b public.bookings%rowtype;
  v_actor public.booking_actor;
  v_rule public.booking_transitions%rowtype;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_slot tstzrange;
  v_resched public.booking_reschedule_requests%rowtype;
  v_since timestamptz;
  v_meta jsonb := '{}'::jsonb;
begin
  select * into v_b from public.bookings where id = p_booking_id for update;
  if not found then
    perform private.fail('NOT_FOUND');
  end if;

  if p_action like 'ADMIN\_%' then
    if not public.has_permission('bookings.manage') then
      perform private.fail('NOT_FOUND');
    end if;
    v_actor := 'ADMIN';
  elsif v_b.customer_id = v_uid then
    v_actor := 'CUSTOMER';
  elsif v_b.provider_id = v_uid then
    v_actor := 'PROVIDER';
  else
    perform private.fail('NOT_FOUND'); -- do not reveal other people's bookings
  end if;

  if p_expected_version is not null and p_expected_version <> v_b.version then
    perform private.fail('VERSION_CONFLICT');
  end if;

  select * into v_rule from public.booking_transitions
  where action = p_action and from_status = v_b.status and actor = v_actor;
  if not found then
    perform private.fail('INVALID_TRANSITION', p_action || ' from ' || v_b.status);
  end if;
  if v_rule.requires_reason and (v_reason is null or char_length(v_reason) < 3) then
    perform private.fail('REASON_REQUIRED');
  end if;
  v_reason := left(v_reason, 1000);

  case p_action
    when 'ACCEPT' then
      -- Serialise acceptances per provider and re-validate availability (rule 7).
      perform 1 from public.provider_profiles where id = v_b.provider_id for update;
      if not private.provider_is_bookable(v_b.provider_id) then
        perform private.fail('PROVIDER_NOT_BOOKABLE');
      end if;
      if lower(v_b.requested_slot) <= now() then
        perform private.fail('SLOT_IN_PAST');
      end if;
      if not private.slot_fits_availability(v_b.provider_id, v_b.requested_slot)
         or private.slot_is_unavailable(v_b.provider_id, v_b.requested_slot) then
        perform private.fail('OUTSIDE_AVAILABILITY');
      end if;
      begin
        update public.bookings set status = 'ACCEPTED' where id = v_b.id;
      exception when exclusion_violation then
        perform private.fail('SLOT_CONFLICT');
      end;

    when 'REJECT' then
      update public.bookings set status = 'REJECTED', rejection_reason = v_reason where id = v_b.id;

    when 'CANCEL' then
      update public.booking_reschedule_requests set status = 'WITHDRAWN', responded_at = now()
      where booking_id = v_b.id and status = 'PENDING';
      update public.bookings set status = 'CANCELLED', cancellation_reason = v_reason, cancelled_by = v_actor
      where id = v_b.id;

    when 'REQUEST_RESCHEDULE' then
      begin
        v_slot := tstzrange((p_payload ->> 'slot_start')::timestamptz, (p_payload ->> 'slot_end')::timestamptz, '[)');
      exception when others then
        perform private.fail('VALIDATION_ERROR', 'slot');
      end;
      perform private.validate_slot(v_b.provider_id, v_slot);
      insert into public.booking_reschedule_requests (booking_id, proposed_by, proposed_by_user, previous_slot, proposed_slot, reason)
      values (v_b.id, v_actor, v_uid, v_b.requested_slot, v_slot, v_reason);
      update public.bookings set status = 'RESCHEDULE_REQUESTED' where id = v_b.id;
      v_meta := jsonb_build_object('proposed_start', lower(v_slot), 'proposed_end', upper(v_slot));

    when 'ACCEPT_RESCHEDULE', 'DECLINE_RESCHEDULE' then
      select * into v_resched from public.booking_reschedule_requests
      where booking_id = v_b.id and status = 'PENDING' for update;
      if not found then
        perform private.fail('INVALID_TRANSITION', 'no pending reschedule');
      end if;
      if v_resched.proposed_by = v_actor then
        perform private.fail('FORBIDDEN', 'the other party must respond');
      end if;
      if p_action = 'ACCEPT_RESCHEDULE' then
        perform 1 from public.provider_profiles where id = v_b.provider_id for update;
        perform private.validate_slot(v_b.provider_id, v_resched.proposed_slot);
        begin
          update public.bookings set status = 'ACCEPTED', requested_slot = v_resched.proposed_slot where id = v_b.id;
        exception when exclusion_violation then
          perform private.fail('SLOT_CONFLICT');
        end;
        update public.booking_reschedule_requests set status = 'ACCEPTED', responded_at = now() where id = v_resched.id;
      else
        update public.booking_reschedule_requests set status = 'DECLINED', responded_at = now() where id = v_resched.id;
        update public.bookings set status = 'ACCEPTED' where id = v_b.id;
      end if;
      v_meta := jsonb_build_object('reschedule_request_id', v_resched.id);

    when 'START' then
      update public.bookings set status = 'IN_PROGRESS' where id = v_b.id;

    when 'MARK_COMPLETE' then
      update public.bookings set status = 'COMPLETION_PENDING' where id = v_b.id;

    when 'CONFIRM_COMPLETION' then
      update public.bookings set status = 'COMPLETED', completed_at = now(), completion_confirmed_by = 'CUSTOMER'
      where id = v_b.id;

    when 'DISPUTE' then
      update public.bookings set status = 'DISPUTED' where id = v_b.id;

    when 'ADMIN_COMPLETE' then
      if v_b.status = 'COMPLETION_PENDING' then
        -- Disclosed fallback (decision D-3): only after the configured waiting period.
        select max(created_at) into v_since from public.booking_status_history
        where booking_id = v_b.id and to_status = 'COMPLETION_PENDING';
        if v_since is null or v_since > now() - make_interval(days => private.booking_rule('completion_admin_fallback_days', 14)) then
          perform private.fail('FALLBACK_NOT_YET_ALLOWED');
        end if;
      end if;
      update public.bookings set status = 'COMPLETED', completed_at = now(), completion_confirmed_by = 'ADMIN'
      where id = v_b.id;

    when 'ADMIN_CANCEL' then
      update public.bookings set status = 'CANCELLED', cancellation_reason = v_reason, cancelled_by = 'ADMIN'
      where id = v_b.id;

    else
      perform private.fail('INVALID_TRANSITION');
  end case;

  update public.bookings set version = version + 1 where id = v_b.id;

  insert into public.booking_status_history (booking_id, from_status, to_status, action, actor_id, actor_type, reason, metadata, request_id)
  values (v_b.id, v_b.status, v_rule.to_status, p_action, v_uid, v_actor, v_reason, v_meta, p_request_id);

  if v_actor = 'ADMIN' then
    perform private.audit('bookings.intervene', 'BOOKING', v_b.id::text,
      jsonb_build_object('action', p_action, 'from', v_b.status, 'to', v_rule.to_status, 'reason', v_reason), p_request_id);
  end if;

  -- Notify the other party (both parties for admin interventions).
  if v_actor in ('PROVIDER', 'ADMIN') then
    perform private.notify(v_b.customer_id, 'booking.' || lower(p_action),
      'Booking ' || v_b.reference || ': ' || replace(initcap(lower(v_rule.to_status::text)), '_', ' '),
      v_reason, '/customer/bookings/' || v_b.id,
      jsonb_build_object('booking_id', v_b.id, 'reference', v_b.reference, 'status', v_rule.to_status));
  end if;
  if v_actor in ('CUSTOMER', 'ADMIN') then
    perform private.notify(v_b.provider_id, 'booking.' || lower(p_action),
      'Booking ' || v_b.reference || ': ' || replace(initcap(lower(v_rule.to_status::text)), '_', ' '),
      v_reason, '/provider/bookings/' || v_b.id,
      jsonb_build_object('booking_id', v_b.id, 'reference', v_b.reference, 'status', v_rule.to_status));
  end if;

  return v_rule.to_status;
end;
$$;

-- Provider proposes an estimated quote. Supersedes the previous open quote.
create function public.propose_booking_quote(
  p_booking_id uuid,
  p_amount numeric,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_user();
  v_b public.bookings%rowtype;
  v_id uuid;
begin
  select * into v_b from public.bookings where id = p_booking_id for update;
  if not found or v_b.provider_id <> v_uid then
    perform private.fail('NOT_FOUND');
  end if;
  if v_b.status not in ('PENDING', 'ACCEPTED', 'RESCHEDULE_REQUESTED', 'IN_PROGRESS') then
    perform private.fail('INVALID_TRANSITION');
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000000 then
    perform private.fail('VALIDATION_ERROR', 'amount');
  end if;
  update public.booking_quotes set status = 'SUPERSEDED', responded_at = now()
  where booking_id = v_b.id and status = 'PROPOSED';
  insert into public.booking_quotes (booking_id, provider_id, amount, notes)
  values (v_b.id, v_uid, round(p_amount, 2), left(nullif(btrim(p_notes), ''), 1000))
  returning id into v_id;
  update public.bookings set estimated_quote_id = v_id, version = version + 1 where id = v_b.id;
  perform private.notify(v_b.customer_id, 'booking.quote_proposed', 'New quote for ' || v_b.reference,
    'The professional proposed NPR ' || to_char(round(p_amount, 2), 'FM999,999,990.00') || '.',
    '/customer/bookings/' || v_b.id, jsonb_build_object('booking_id', v_b.id, 'quote_id', v_id));
  return v_id;
end;
$$;

-- Customer accepts or declines the current quote. Accepting sets the agreed quote.
create function public.respond_booking_quote(p_quote_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_user();
  v_q public.booking_quotes%rowtype;
  v_b public.bookings%rowtype;
begin
  select * into v_q from public.booking_quotes where id = p_quote_id for update;
  if not found then
    perform private.fail('NOT_FOUND');
  end if;
  select * into v_b from public.bookings where id = v_q.booking_id for update;
  if v_b.customer_id <> v_uid then
    perform private.fail('NOT_FOUND');
  end if;
  if v_q.status <> 'PROPOSED' then
    perform private.fail('INVALID_TRANSITION');
  end if;
  update public.booking_quotes set status = case when p_accept then 'ACCEPTED' else 'DECLINED' end, responded_at = now()
  where id = v_q.id;
  if p_accept then
    update public.bookings set agreed_quote_id = v_q.id, version = version + 1 where id = v_b.id;
  end if;
  perform private.notify(v_b.provider_id, 'booking.quote_' || case when p_accept then 'accepted' else 'declined' end,
    'Quote ' || case when p_accept then 'accepted' else 'declined' end || ' for ' || v_b.reference, null,
    '/provider/bookings/' || v_b.id, jsonb_build_object('booking_id', v_b.id, 'quote_id', v_q.id));
end;
$$;

-- Messages between the two parties (communication history). CLARIFICATION_REQUEST is provider-only.
create function public.post_booking_message(p_booking_id uuid, p_body text, p_kind text default 'MESSAGE')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_user();
  v_b public.bookings%rowtype;
  v_id uuid;
  v_to uuid;
begin
  select * into v_b from public.bookings where id = p_booking_id;
  if not found or v_uid not in (v_b.customer_id, v_b.provider_id) then
    perform private.fail('NOT_FOUND');
  end if;
  if p_kind not in ('MESSAGE', 'CLARIFICATION_REQUEST') then
    perform private.fail('VALIDATION_ERROR', 'kind');
  end if;
  if p_kind = 'CLARIFICATION_REQUEST' and v_uid <> v_b.provider_id then
    perform private.fail('FORBIDDEN');
  end if;
  if v_b.status in ('COMPLETED', 'REJECTED', 'CANCELLED') then
    perform private.fail('BOOKING_CLOSED');
  end if;
  insert into public.booking_messages (booking_id, sender_id, kind, body)
  values (v_b.id, v_uid, p_kind, left(btrim(p_body), 2000)) returning id into v_id;

  v_to := case when v_uid = v_b.customer_id then v_b.provider_id else v_b.customer_id end;
  perform private.notify(v_to, 'booking.message', 'New message about ' || v_b.reference, left(btrim(p_body), 200),
    case when v_to = v_b.customer_id then '/customer/bookings/' else '/provider/bookings/' end || v_b.id,
    jsonb_build_object('booking_id', v_b.id));
  return v_id;
end;
$$;

-- =============================================================================
-- Phase 4: provider self-service.
--  * `incoming` quarantine bucket for direct-to-storage uploads (signed URLs).
--    Files are validated and re-encoded by the server before being moved to
--    their final bucket; nothing in `incoming` is ever served.
--  * Atomic RPCs for replacing service areas and the weekly schedule.
--  * Verified-name re-review: changing the legal name of an identity-verified
--    provider revokes the identity badge and takes the profile offline until a
--    new verification is approved (master prompt §9.7).
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('incoming', 'incoming', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
-- No client policies on `incoming`: uploads use short-lived signed upload URLs
-- created by the server after an authorisation check.

-- ---------------------------------------------------------------------------
-- Service areas: replace the whole set in one transaction.
-- ---------------------------------------------------------------------------
create function public.set_provider_service_areas(p_local_level_ids integer[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_user();
  v_ids integer[] := (select array_agg(distinct x) from unnest(coalesce(p_local_level_ids, '{}')) x);
begin
  if not public.has_role('PROVIDER') then
    perform private.fail('FORBIDDEN');
  end if;
  if coalesce(cardinality(v_ids), 0) = 0 then
    perform private.fail('VALIDATION_ERROR', 'at least one service area is required');
  end if;
  if cardinality(v_ids) > 60 then
    perform private.fail('VALIDATION_ERROR', 'too many service areas');
  end if;
  if exists (select 1 from unnest(v_ids) x where not exists (
      select 1 from public.local_levels ll where ll.id = x and ll.is_active)) then
    perform private.fail('VALIDATION_ERROR', 'unknown location');
  end if;

  delete from public.provider_service_areas where provider_id = v_uid and local_level_id <> all (v_ids);
  insert into public.provider_service_areas (provider_id, local_level_id)
  select v_uid, x from unnest(v_ids) x
  on conflict do nothing;
  return cardinality(v_ids);
end;
$$;

-- ---------------------------------------------------------------------------
-- Weekly schedule: replace all windows in one transaction.
-- p_windows: [{ "day": 0-6, "start": "09:00", "end": "13:00" }, ...]
-- Overlapping windows on the same day are rejected by the exclusion constraint.
-- Accepted bookings are unaffected (they keep their reserved time).
-- ---------------------------------------------------------------------------
create function public.set_provider_availability(p_windows jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_active_user();
  v_count integer;
begin
  if not public.has_role('PROVIDER') then
    perform private.fail('FORBIDDEN');
  end if;
  if p_windows is null or jsonb_typeof(p_windows) <> 'array' or jsonb_array_length(p_windows) > 42 then
    perform private.fail('VALIDATION_ERROR', 'windows');
  end if;

  delete from public.provider_availability where provider_id = v_uid;
  begin
    insert into public.provider_availability (provider_id, day_of_week, start_time, end_time)
    select v_uid, (w ->> 'day')::smallint, (w ->> 'start')::time, (w ->> 'end')::time
    from jsonb_array_elements(p_windows) w;
  exception
    when exclusion_violation then perform private.fail('OVERLAPPING_HOURS');
    when check_violation or invalid_text_representation or invalid_datetime_format or datetime_field_overflow then
      perform private.fail('VALIDATION_ERROR', 'invalid working hours');
  end;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Accepted bookings that overlap a proposed leave period (so the UI can warn).
create function public.my_bookings_overlapping(p_start timestamptz, p_end timestamptz)
returns table (booking_id uuid, reference text, requested_slot tstzrange, status public.booking_status)
language sql
stable
security invoker
set search_path = ''
as $$
  select b.id, b.reference, b.requested_slot, b.status
  from public.bookings b
  where b.provider_id = (select auth.uid())
    and b.status in ('ACCEPTED', 'RESCHEDULE_REQUESTED', 'IN_PROGRESS')
    and b.requested_slot && tstzrange(p_start, p_end, '[)')
  order by lower(b.requested_slot);
$$;

-- ---------------------------------------------------------------------------
-- Verified-name re-review
-- ---------------------------------------------------------------------------
create function private.provider_name_change_rereview()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.full_name is distinct from old.full_name
     and exists (select 1 from public.provider_credentials pc
                 where pc.provider_id = new.id and pc.credential_type = 'IDENTITY' and pc.revoked_at is null) then
    update public.provider_credentials
    set revoked_at = now(), revoked_reason = 'Legal name changed; identity must be re-verified'
    where provider_id = new.id and credential_type = 'IDENTITY' and revoked_at is null;

    update public.provider_profiles set status = 'ONBOARDING'
    where id = new.id and status in ('ACTIVE', 'PENDING_VERIFICATION');

    insert into public.admin_audit_logs (actor_id, action, target_type, target_id, metadata)
    values (auth.uid(), 'verification.rereview_required', 'PROVIDER', new.id::text,
            jsonb_build_object('reason', 'legal name changed'));

    perform private.notify(new.id, 'verification.rereview_required', 'Please verify your identity again',
      'You changed the legal name on your account. Your identity badge was removed and your profile is hidden until a new verification is approved.',
      '/provider/verification', '{}'::jsonb);
  end if;
  return new;
end;
$$;

create trigger profiles_provider_name_rereview after update of full_name on public.profiles
  for each row execute function private.provider_name_change_rereview();

grant execute on function
  public.set_provider_service_areas(integer[]),
  public.set_provider_availability(jsonb),
  public.my_bookings_overlapping(timestamptz, timestamptz)
to authenticated;

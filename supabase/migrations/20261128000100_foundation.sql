-- =============================================================================
-- SewaConnect — foundation: extensions, enums, private helpers
-- See docs/DATABASE_DESIGN.md §1–2.
-- =============================================================================

create extension if not exists citext with schema extensions;
create extension if not exists btree_gist with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- Internal helpers live in `private`, which is not exposed through the Data API.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('CUSTOMER', 'PROVIDER', 'MODERATOR', 'ADMIN', 'SUPER_ADMIN');
create type public.account_status as enum ('ACTIVE', 'SUSPENDED', 'PENDING_DELETION', 'DELETED');
create type public.local_level_type as enum ('METROPOLITAN', 'SUB_METROPOLITAN', 'MUNICIPALITY', 'RURAL_MUNICIPALITY');
create type public.verification_status as enum (
  'DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'ADDITIONAL_INFORMATION_REQUIRED', 'APPROVED', 'REJECTED', 'EXPIRED'
);
create type public.credential_type as enum ('IDENTITY', 'QUALIFICATION', 'ADDRESS', 'REFERENCE', 'OTHER');
create type public.credential_review_result as enum ('PENDING', 'ACCEPTED', 'REJECTED', 'NOT_APPLICABLE');
create type public.provider_status as enum ('ONBOARDING', 'PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'DEACTIVATED');
create type public.pricing_type as enum ('FIXED', 'STARTING_FROM', 'HOURLY', 'REQUIRES_INSPECTION', 'CUSTOM_QUOTE');
create type public.moderation_status as enum ('ACTIVE', 'FLAGGED', 'HIDDEN', 'REMOVED');
create type public.booking_status as enum (
  'PENDING', 'ACCEPTED', 'RESCHEDULE_REQUESTED', 'IN_PROGRESS', 'COMPLETION_PENDING',
  'COMPLETED', 'REJECTED', 'CANCELLED', 'DISPUTED'
);
create type public.booking_actor as enum ('CUSTOMER', 'PROVIDER', 'ADMIN', 'SYSTEM');
create type public.complaint_status as enum ('OPEN', 'UNDER_REVIEW', 'WAITING_FOR_RESPONSE', 'RESOLVED', 'CLOSED');
create type public.complaint_priority as enum ('LOW', 'MEDIUM', 'HIGH', 'URGENT');
create type public.payment_status as enum ('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED');
create type public.notification_channel as enum ('IN_APP', 'EMAIL', 'SMS');
create type public.outbox_status as enum ('PENDING', 'PROCESSING', 'SENT', 'FAILED', 'DEAD');

-- ---------------------------------------------------------------------------
-- Generic triggers
-- ---------------------------------------------------------------------------
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Append-only enforcement for history and audit tables (ADR 007).
-- Fires for every role, including service_role.
create function private.prevent_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'SC:APPEND_ONLY: % on %.% is not allowed', tg_op, tg_table_schema, tg_table_name
    using errcode = 'P0001';
end;
$$;

-- Raises a typed application error. The app maps the `SC:<CODE>` prefix to AppError codes.
create function private.fail(p_code text, p_detail text default null)
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'SC:%', p_code using errcode = 'P0001', detail = coalesce(p_detail, '');
end;
$$;

-- Human-readable reference, e.g. SC-261128-7K3QX (Crockford base32, no I/L/O/U).
create function private.generate_reference(p_prefix text)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  suffix text := '';
begin
  for _ in 1..5 loop
    suffix := suffix || substr(alphabet, 1 + floor(random() * 32)::int, 1);
  end loop;
  return p_prefix || '-' || to_char(now() at time zone 'Asia/Kathmandu', 'YYMMDD') || '-' || suffix;
end;
$$;

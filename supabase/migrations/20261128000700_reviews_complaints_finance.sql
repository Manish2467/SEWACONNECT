-- =============================================================================
-- Reviews, complaints, finance. Write RPCs for these arrive with their
-- features (Phases 5–6); tables, constraints and history guards ship now.
-- =============================================================================

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings (id), -- one review per booking
  provider_id uuid not null references public.provider_profiles (id),
  customer_id uuid not null references public.customer_profiles (id),
  rating smallint not null check (rating between 1 and 5),
  body text not null check (char_length(btrim(body)) between 10 and 2000),
  moderation_status public.moderation_status not null default 'ACTIVE',
  provider_reply text check (char_length(provider_reply) <= 1000),
  provider_replied_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reviews_provider_idx on public.reviews (provider_id, created_at desc) where moderation_status = 'ACTIVE';
create index reviews_customer_idx on public.reviews (customer_id);
create index reviews_moderation_idx on public.reviews (moderation_status, created_at desc);
create trigger reviews_set_updated_at before update on public.reviews
  for each row execute function private.set_updated_at();

-- Ratings and authorship are immutable once written (business rule 11).
create function private.reviews_guard_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.rating is distinct from old.rating
     or new.body is distinct from old.body
     or new.booking_id is distinct from old.booking_id
     or new.customer_id is distinct from old.customer_id
     or new.provider_id is distinct from old.provider_id
     or new.created_at is distinct from old.created_at then
    perform private.fail('REVIEW_IMMUTABLE');
  end if;
  return new;
end;
$$;
create trigger reviews_guard_immutable before update on public.reviews
  for each row execute function private.reviews_guard_immutable();
create trigger reviews_no_delete before delete on public.reviews
  for each row execute function private.prevent_mutation();

-- Maintain the provider's rating aggregate from ACTIVE reviews only.
create function private.refresh_provider_rating()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.provider_profiles pp
  set rating_avg = agg.avg_rating, rating_count = agg.cnt
  from (
    select round(avg(r.rating)::numeric, 2) as avg_rating, count(*)::int as cnt
    from public.reviews r
    where r.provider_id = new.provider_id and r.moderation_status = 'ACTIVE'
  ) agg
  where pp.id = new.provider_id;
  return null;
end;
$$;
create trigger reviews_refresh_rating after insert or update of moderation_status on public.reviews
  for each row execute function private.refresh_provider_rating();

create table public.review_media (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews (id),
  storage_path text not null unique check (char_length(storage_path) <= 300),
  moderation_status public.moderation_status not null default 'ACTIVE',
  created_at timestamptz not null default now()
);
create index review_media_review_idx on public.review_media (review_id);

create table public.review_reports (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews (id),
  reporter_id uuid not null references public.profiles (id),
  reason_code text not null check (reason_code in ('SPAM', 'OFFENSIVE', 'FALSE_INFORMATION', 'PRIVACY', 'OTHER')),
  details text check (char_length(details) <= 1000),
  status text not null default 'OPEN' check (status in ('OPEN', 'ACTIONED', 'DISMISSED')),
  created_at timestamptz not null default now(),
  unique (review_id, reporter_id)
);
create index review_reports_status_idx on public.review_reports (status, created_at desc);

create table public.review_moderation_history (
  id bigint generated always as identity primary key,
  review_id uuid not null references public.reviews (id),
  previous_status public.moderation_status not null,
  new_status public.moderation_status not null,
  actor_id uuid not null references public.profiles (id),
  reason text not null,
  request_id text,
  created_at timestamptz not null default now()
);
create index review_moderation_history_review_idx on public.review_moderation_history (review_id, created_at);
create trigger review_moderation_history_append_only before update or delete on public.review_moderation_history
  for each row execute function private.prevent_mutation();

-- ---------------------------------------------------------------------------
-- Complaints
-- ---------------------------------------------------------------------------
create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique check (reference ~ '^CMP-[0-9]{6}-[0-9A-Z]{5}$'),
  reporter_id uuid not null references public.profiles (id),
  against_user_id uuid references public.profiles (id),
  booking_id uuid references public.bookings (id),
  category text not null check (category in ('SERVICE_QUALITY', 'NO_SHOW', 'SAFETY', 'PAYMENT', 'HARASSMENT', 'FRAUD', 'OTHER')),
  description text not null check (char_length(btrim(description)) between 10 and 4000),
  priority public.complaint_priority not null default 'MEDIUM',
  status public.complaint_status not null default 'OPEN',
  assigned_to uuid references public.profiles (id),
  resolution_notes text check (char_length(resolution_notes) <= 4000),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (against_user_id is null or against_user_id <> reporter_id)
);
create index complaints_status_idx on public.complaints (status, priority, created_at desc);
create index complaints_reporter_idx on public.complaints (reporter_id);
create index complaints_against_idx on public.complaints (against_user_id);
create index complaints_booking_idx on public.complaints (booking_id);
create index complaints_assigned_idx on public.complaints (assigned_to);
create trigger complaints_set_updated_at before update on public.complaints
  for each row execute function private.set_updated_at();

create table public.complaint_messages (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id),
  sender_id uuid not null references public.profiles (id),
  visibility text not null default 'PARTIES' check (visibility in ('PARTIES', 'INTERNAL')),
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index complaint_messages_complaint_idx on public.complaint_messages (complaint_id, created_at);
create trigger complaint_messages_append_only before update or delete on public.complaint_messages
  for each row execute function private.prevent_mutation();

create table public.complaint_attachments (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id),
  uploaded_by uuid not null references public.profiles (id),
  storage_path text not null unique check (char_length(storage_path) <= 300),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 10485760),
  created_at timestamptz not null default now()
);
create index complaint_attachments_complaint_idx on public.complaint_attachments (complaint_id);

create table public.complaint_history (
  id bigint generated always as identity primary key,
  complaint_id uuid not null references public.complaints (id),
  field text not null check (field in ('status', 'priority', 'assigned_to', 'created')),
  old_value text,
  new_value text,
  actor_id uuid references public.profiles (id),
  note text,
  request_id text,
  created_at timestamptz not null default now()
);
create index complaint_history_complaint_idx on public.complaint_history (complaint_id, created_at);
create trigger complaint_history_append_only before update or delete on public.complaint_history
  for each row execute function private.prevent_mutation();

-- ---------------------------------------------------------------------------
-- Finance: records only in the pilot (decision D-4). No credentials stored.
-- ---------------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references public.bookings (id),
  payer_id uuid references public.profiles (id),
  amount numeric(12, 2) not null check (amount > 0),
  currency char(3) not null default 'NPR',
  method text not null check (method in ('CASH', 'ESEWA', 'KHALTI', 'FONEPAY', 'BANK', 'OTHER')),
  status public.payment_status not null default 'PENDING',
  source text not null check (source in ('GATEWAY', 'MANUAL')),
  gateway text,
  gateway_reference text,
  gateway_verified_at timestamptz,
  recorded_by uuid references public.profiles (id),
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A gateway payment can only be SUCCESS after server-side verification with the provider.
  check (not (source = 'GATEWAY' and status = 'SUCCESS' and gateway_verified_at is null)),
  check (source <> 'MANUAL' or recorded_by is not null)
);
create index payments_booking_idx on public.payments (booking_id);
create index payments_status_idx on public.payments (status, created_at desc);
create unique index payments_gateway_reference_key on public.payments (gateway, gateway_reference) where gateway_reference is not null;
create trigger payments_set_updated_at before update on public.payments
  for each row execute function private.set_updated_at();

create table public.payment_status_history (
  id bigint generated always as identity primary key,
  payment_id uuid not null references public.payments (id),
  previous_status public.payment_status,
  new_status public.payment_status not null,
  actor_id uuid references public.profiles (id),
  reason text,
  request_id text,
  created_at timestamptz not null default now()
);
create trigger payment_status_history_append_only before update or delete on public.payment_status_history
  for each row execute function private.prevent_mutation();

-- Financial records are never silently overwritten: amounts are immutable, deletes forbidden.
create function private.payments_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.amount is distinct from old.amount or new.currency is distinct from old.currency
     or new.booking_id is distinct from old.booking_id or new.source is distinct from old.source then
    perform private.fail('PAYMENT_IMMUTABLE');
  end if;
  if new.status is distinct from old.status then
    insert into public.payment_status_history (payment_id, previous_status, new_status, actor_id)
    values (new.id, old.status, new.status, auth.uid());
  end if;
  return new;
end;
$$;
create trigger payments_guard before update on public.payments
  for each row execute function private.payments_guard();
create trigger payments_no_delete before delete on public.payments
  for each row execute function private.prevent_mutation();

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments (id),
  amount numeric(12, 2) not null check (amount > 0),
  reason text not null check (char_length(btrim(reason)) between 3 and 1000),
  status public.payment_status not null default 'PENDING' check (status in ('PENDING', 'SUCCESS', 'FAILED')),
  gateway_reference text,
  recorded_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);
create index refunds_payment_idx on public.refunds (payment_id);
create trigger refunds_no_delete before delete on public.refunds
  for each row execute function private.prevent_mutation();

-- Feature-flagged (off for the pilot); schema reserved so reporting can be added without migration churn.
create table public.provider_subscriptions (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.provider_profiles (id),
  plan text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  status text not null check (status in ('ACTIVE', 'EXPIRED', 'CANCELLED')),
  created_at timestamptz not null default now()
);
create index provider_subscriptions_provider_idx on public.provider_subscriptions (provider_id);

create table public.commission_records (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id),
  amount numeric(12, 2) not null check (amount >= 0),
  rate numeric(5, 4) not null check (rate between 0 and 1),
  created_at timestamptz not null default now()
);
create index commission_records_booking_idx on public.commission_records (booking_id);

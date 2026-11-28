-- =============================================================================
-- Booking engine tables. Status changes happen only through
-- public.booking_transition() (see 20261128001000_booking_rpcs.sql).
-- =============================================================================

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique check (reference ~ '^SC-[0-9]{6}-[0-9A-Z]{5}$'),
  customer_id uuid not null references public.customer_profiles (id),
  provider_id uuid not null references public.provider_profiles (id),
  provider_service_id uuid not null references public.provider_services (id),
  category_id uuid not null references public.service_categories (id),
  status public.booking_status not null default 'PENDING',
  description text not null check (char_length(btrim(description)) between 10 and 2000),
  problem_details text check (char_length(problem_details) <= 2000),
  special_instructions text check (char_length(special_instructions) <= 1000),
  local_level_id integer not null references public.local_levels (id),
  ward smallint check (ward between 1 and 40),
  requested_slot tstzrange not null check (
    not isempty(requested_slot) and lower(requested_slot) is not null and upper(requested_slot) is not null
    and upper(requested_slot) - lower(requested_slot) <= interval '12 hours'
  ),
  timezone text not null default 'Asia/Kathmandu',
  estimated_quote_id uuid,
  agreed_quote_id uuid,
  rejection_reason text check (char_length(rejection_reason) <= 1000),
  cancellation_reason text check (char_length(cancellation_reason) <= 1000),
  cancelled_by public.booking_actor,
  completed_at timestamptz,
  completion_confirmed_by public.booking_actor,
  version integer not null default 1,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (customer_id <> provider_id),
  check (lower(requested_slot) > created_at),
  check (status <> 'REJECTED' or rejection_reason is not null),
  check (status <> 'CANCELLED' or cancellation_reason is not null)
);
create index bookings_customer_idx on public.bookings (customer_id, created_at desc);
create index bookings_provider_status_idx on public.bookings (provider_id, status, lower(requested_slot));
create index bookings_status_created_idx on public.bookings (status, created_at desc);
create index bookings_provider_service_idx on public.bookings (provider_service_id);
create index bookings_category_idx on public.bookings (category_id);
create index bookings_local_level_idx on public.bookings (local_level_id);
create trigger bookings_set_updated_at before update on public.bookings
  for each row execute function private.set_updated_at();

-- Exact address and phone number. Separate table so RLS can reveal them to the
-- provider only after the booking is accepted (privacy by design).
create table public.booking_private_details (
  booking_id uuid primary key references public.bookings (id) on delete restrict,
  address_line text not null check (char_length(btrim(address_line)) between 3 and 200),
  landmark text check (char_length(landmark) <= 160),
  contact_phone text not null check (contact_phone ~ '^\+977[0-9]{9,10}$')
);

-- Database-level double-booking guard (ADR 004). Only committed bookings reserve
-- time; pending requests may overlap (decision D-8).
alter table public.bookings add constraint bookings_no_overlap
  exclude using gist (provider_id with =, requested_slot with &&)
  where (status in ('ACCEPTED', 'RESCHEDULE_REQUESTED', 'IN_PROGRESS'));

-- Reference data: the only legal transitions. Mirrored in
-- src/lib/domain/booking-transitions.ts and checked by an integration test.
create table public.booking_transitions (
  action text not null,
  from_status public.booking_status not null,
  to_status public.booking_status not null,
  actor public.booking_actor not null,
  requires_reason boolean not null default false,
  primary key (action, from_status, actor)
);

insert into public.booking_transitions (action, from_status, to_status, actor, requires_reason) values
  ('ACCEPT',               'PENDING',              'ACCEPTED',             'PROVIDER', false),
  ('REJECT',               'PENDING',              'REJECTED',             'PROVIDER', true),
  ('CANCEL',               'PENDING',              'CANCELLED',            'CUSTOMER', true),
  ('CANCEL',               'ACCEPTED',             'CANCELLED',            'CUSTOMER', true),
  ('CANCEL',               'ACCEPTED',             'CANCELLED',            'PROVIDER', true),
  ('CANCEL',               'RESCHEDULE_REQUESTED', 'CANCELLED',            'CUSTOMER', true),
  ('CANCEL',               'RESCHEDULE_REQUESTED', 'CANCELLED',            'PROVIDER', true),
  ('REQUEST_RESCHEDULE',   'ACCEPTED',             'RESCHEDULE_REQUESTED', 'CUSTOMER', true),
  ('REQUEST_RESCHEDULE',   'ACCEPTED',             'RESCHEDULE_REQUESTED', 'PROVIDER', true),
  ('ACCEPT_RESCHEDULE',    'RESCHEDULE_REQUESTED', 'ACCEPTED',             'CUSTOMER', false),
  ('ACCEPT_RESCHEDULE',    'RESCHEDULE_REQUESTED', 'ACCEPTED',             'PROVIDER', false),
  ('DECLINE_RESCHEDULE',   'RESCHEDULE_REQUESTED', 'ACCEPTED',             'CUSTOMER', false),
  ('DECLINE_RESCHEDULE',   'RESCHEDULE_REQUESTED', 'ACCEPTED',             'PROVIDER', false),
  ('START',                'ACCEPTED',             'IN_PROGRESS',          'PROVIDER', false),
  ('MARK_COMPLETE',        'IN_PROGRESS',          'COMPLETION_PENDING',   'PROVIDER', false),
  ('CONFIRM_COMPLETION',   'COMPLETION_PENDING',   'COMPLETED',            'CUSTOMER', false),
  ('DISPUTE',              'IN_PROGRESS',          'DISPUTED',             'CUSTOMER', true),
  ('DISPUTE',              'IN_PROGRESS',          'DISPUTED',             'PROVIDER', true),
  ('DISPUTE',              'COMPLETION_PENDING',   'DISPUTED',             'CUSTOMER', true),
  ('ADMIN_COMPLETE',       'DISPUTED',             'COMPLETED',            'ADMIN',    true),
  ('ADMIN_COMPLETE',       'COMPLETION_PENDING',   'COMPLETED',            'ADMIN',    true),
  ('ADMIN_CANCEL',         'DISPUTED',             'CANCELLED',            'ADMIN',    true);

create table public.booking_status_history (
  id bigint generated always as identity primary key,
  booking_id uuid not null references public.bookings (id),
  from_status public.booking_status,
  to_status public.booking_status not null,
  action text not null,
  actor_id uuid references public.profiles (id),
  actor_type public.booking_actor not null,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  request_id text,
  created_at timestamptz not null default now()
);
create index booking_status_history_booking_idx on public.booking_status_history (booking_id, created_at);
create trigger booking_status_history_append_only before update or delete on public.booking_status_history
  for each row execute function private.prevent_mutation();

create table public.booking_attachments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete restrict,
  uploaded_by uuid not null references public.profiles (id),
  storage_path text not null unique check (char_length(storage_path) <= 300),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 8388608),
  created_at timestamptz not null default now()
);
create index booking_attachments_booking_idx on public.booking_attachments (booking_id);

create table public.booking_quotes (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id),
  provider_id uuid not null references public.provider_profiles (id),
  amount numeric(12, 2) not null check (amount > 0),
  currency char(3) not null default 'NPR',
  notes text check (char_length(notes) <= 1000),
  status text not null default 'PROPOSED' check (status in ('PROPOSED', 'ACCEPTED', 'SUPERSEDED', 'DECLINED')),
  created_at timestamptz not null default now(),
  responded_at timestamptz
);
create index booking_quotes_booking_idx on public.booking_quotes (booking_id, created_at desc);

alter table public.bookings
  add constraint bookings_estimated_quote_fk foreign key (estimated_quote_id) references public.booking_quotes (id),
  add constraint bookings_agreed_quote_fk foreign key (agreed_quote_id) references public.booking_quotes (id);

create table public.booking_reschedule_requests (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id),
  proposed_by public.booking_actor not null check (proposed_by in ('CUSTOMER', 'PROVIDER')),
  proposed_by_user uuid not null references public.profiles (id),
  previous_slot tstzrange not null,
  proposed_slot tstzrange not null check (not isempty(proposed_slot)),
  reason text not null check (char_length(btrim(reason)) between 3 and 1000),
  status text not null default 'PENDING' check (status in ('PENDING', 'ACCEPTED', 'DECLINED', 'WITHDRAWN')),
  responded_at timestamptz,
  created_at timestamptz not null default now()
);
create index booking_reschedule_requests_booking_idx on public.booking_reschedule_requests (booking_id, created_at desc);
create unique index booking_reschedule_requests_one_pending on public.booking_reschedule_requests (booking_id)
  where status = 'PENDING';

create table public.booking_messages (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id),
  sender_id uuid references public.profiles (id),
  kind text not null default 'MESSAGE' check (kind in ('MESSAGE', 'CLARIFICATION_REQUEST', 'SYSTEM')),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index booking_messages_booking_idx on public.booking_messages (booking_id, created_at);
create trigger booking_messages_append_only before update or delete on public.booking_messages
  for each row execute function private.prevent_mutation();

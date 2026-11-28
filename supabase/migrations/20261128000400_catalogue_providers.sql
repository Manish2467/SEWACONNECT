-- =============================================================================
-- Service catalogue, provider profiles, verification, availability, customers.
-- provider_profiles holds only publicly displayable data; identity documents
-- and address details live in verification_* tables (principle 1, §12).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Categories (admin-managed; never hardcoded in the frontend)
-- ---------------------------------------------------------------------------
create table public.service_categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.service_categories (id),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  name_en text not null check (char_length(btrim(name_en)) between 2 and 80),
  name_ne text check (char_length(name_ne) <= 80),
  description text check (char_length(description) <= 500),
  icon text check (icon ~ '^[a-z0-9-]{1,40}$'),
  image_path text check (char_length(image_path) <= 300),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (parent_id is null or parent_id <> id)
);
create index service_categories_parent_id_idx on public.service_categories (parent_id);
create index service_categories_active_sort_idx on public.service_categories (is_active, sort_order);
create trigger service_categories_set_updated_at before update on public.service_categories
  for each row execute function private.set_updated_at();

-- Initial catalogue from the product brief. Administrators can edit, reorder and deactivate these.
insert into public.service_categories (slug, name_en, name_ne, description, icon, sort_order) values
  ('electrician', 'Electrician', 'बिजुली मिस्त्री', 'Wiring, fittings, repairs and electrical installations.', 'zap', 10),
  ('plumber', 'Plumber', 'प्लम्बर', 'Leaks, pipes, taps, tanks and bathroom fittings.', 'wrench', 20),
  ('home-cleaning', 'Home Cleaning', 'घर सफाई', 'Regular and deep cleaning for homes and offices.', 'sparkles', 30),
  ('ac-repair', 'AC Repair', 'एसी मर्मत', 'Air conditioner installation, servicing and repair.', 'air-vent', 40),
  ('carpenter', 'Carpenter', 'सिकर्मी', 'Furniture, doors, windows and woodwork.', 'hammer', 50),
  ('painting', 'Painting', 'रंगरोगन', 'Interior and exterior painting and finishing.', 'paint-roller', 60),
  ('vehicle-mechanic', 'Vehicle Mechanic', 'सवारी मिस्त्री', 'Motorbike and car servicing and repair.', 'car', 70),
  ('appliance-repair', 'Appliance Repair', 'उपकरण मर्मत', 'Fridges, washing machines, TVs and kitchen appliances.', 'refrigerator', 80),
  ('computer-it-repair', 'Computer and IT Repair', 'कम्प्युटर तथा आईटी मर्मत', 'Computers, laptops, networks and printers.', 'laptop', 90),
  ('pest-control', 'Pest Control', 'कीट नियन्त्रण', 'Treatment for termites, cockroaches, rodents and more.', 'bug', 100),
  ('moving-shifting', 'Moving and Shifting', 'सामान सार्ने', 'Packing, loading and moving homes and offices.', 'truck', 110),
  ('gardening-landscaping', 'Gardening and Landscaping', 'बगैंचा तथा ल्यान्डस्केपिङ', 'Garden care, planting and landscaping.', 'flower-2', 120);

-- ---------------------------------------------------------------------------
-- Provider profile (public projection)
-- ---------------------------------------------------------------------------
create table public.provider_profiles (
  id uuid primary key references public.profiles (id) on delete restrict,
  slug extensions.citext unique check (slug ~* '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 80),
  public_name text not null check (char_length(btrim(public_name)) between 2 and 80),
  business_name text check (char_length(btrim(business_name)) between 2 and 120),
  headline text check (char_length(headline) <= 120),
  bio text check (char_length(bio) <= 2000),
  photo_path text check (char_length(photo_path) <= 300),
  years_experience smallint check (years_experience between 0 and 60),
  languages text[] not null default '{}' check (cardinality(languages) <= 10),
  primary_category_id uuid references public.service_categories (id),
  base_local_level_id integer references public.local_levels (id),
  status public.provider_status not null default 'ONBOARDING',
  onboarding_step smallint not null default 1 check (onboarding_step between 1 and 7),
  accepting_bookings boolean not null default true,
  contact_preferences jsonb not null default '{}'::jsonb check (jsonb_typeof(contact_preferences) = 'object'),
  is_featured boolean not null default false,
  rating_avg numeric(3, 2) check (rating_avg between 1 and 5),
  rating_count integer not null default 0 check (rating_count >= 0),
  approved_at timestamptz,
  is_demo boolean not null default false,
  search_tsv tsvector generated always as (
    setweight(to_tsvector('simple', coalesce(public_name, '')), 'A')
    || setweight(to_tsvector('simple', coalesce(business_name, '')), 'A')
    || setweight(to_tsvector('simple', coalesce(headline, '')), 'B')
    || setweight(to_tsvector('simple', coalesce(bio, '')), 'C')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index provider_profiles_status_idx on public.provider_profiles (status);
create index provider_profiles_primary_category_idx on public.provider_profiles (primary_category_id);
create index provider_profiles_base_local_level_idx on public.provider_profiles (base_local_level_id);
create index provider_profiles_rating_idx on public.provider_profiles (rating_avg desc nulls last, rating_count desc);
create index provider_profiles_search_idx on public.provider_profiles using gin (search_tsv);
create index provider_profiles_name_trgm_idx on public.provider_profiles using gin (public_name extensions.gin_trgm_ops);
create trigger provider_profiles_set_updated_at before update on public.provider_profiles
  for each row execute function private.set_updated_at();

create table public.provider_experience (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.provider_profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 120),
  organisation text check (char_length(organisation) <= 120),
  start_year smallint check (start_year between 1950 and 2100),
  end_year smallint check (end_year between 1950 and 2100),
  description text check (char_length(description) <= 1000),
  created_at timestamptz not null default now(),
  check (end_year is null or start_year is null or end_year >= start_year)
);
create index provider_experience_provider_id_idx on public.provider_experience (provider_id);

create table public.provider_services (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.provider_profiles (id) on delete cascade,
  category_id uuid not null references public.service_categories (id),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text check (char_length(description) <= 2000),
  pricing_type public.pricing_type not null,
  price_amount numeric(12, 2),
  price_unit text check (char_length(price_unit) <= 40),
  currency char(3) not null default 'NPR',
  is_active boolean not null default true,
  moderation_status public.moderation_status not null default 'ACTIVE',
  moderation_reason text check (char_length(moderation_reason) <= 1000),
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint provider_services_price_matches_type check (
    (pricing_type in ('FIXED', 'STARTING_FROM', 'HOURLY') and price_amount is not null and price_amount > 0)
    or (pricing_type in ('REQUIRES_INSPECTION', 'CUSTOM_QUOTE') and price_amount is null)
  )
);
create index provider_services_provider_id_idx on public.provider_services (provider_id);
create index provider_services_category_active_idx on public.provider_services (category_id, is_active);
create trigger provider_services_set_updated_at before update on public.provider_services
  for each row execute function private.set_updated_at();

create table public.service_media (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.provider_profiles (id) on delete cascade,
  provider_service_id uuid references public.provider_services (id) on delete set null,
  storage_path text not null check (char_length(storage_path) <= 300),
  caption text check (char_length(caption) <= 200),
  moderation_status public.moderation_status not null default 'ACTIVE',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index service_media_provider_id_idx on public.service_media (provider_id);
create index service_media_provider_service_id_idx on public.service_media (provider_service_id);

create table public.provider_service_areas (
  provider_id uuid not null references public.provider_profiles (id) on delete cascade,
  local_level_id integer not null references public.local_levels (id),
  created_at timestamptz not null default now(),
  primary key (provider_id, local_level_id)
);
create index provider_service_areas_local_level_idx on public.provider_service_areas (local_level_id);

-- Weekly schedule in the provider's local time. Several rows per day model breaks.
create table public.provider_availability (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.provider_profiles (id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6), -- 0 = Sunday
  start_time time not null,
  end_time time not null,
  created_at timestamptz not null default now(),
  check (start_time < end_time)
);
create index provider_availability_provider_day_idx on public.provider_availability (provider_id, day_of_week);
-- No overlapping windows on the same day.
alter table public.provider_availability add constraint provider_availability_no_overlap
  exclude using gist (
    provider_id with =,
    day_of_week with =,
    tsrange('2000-01-01'::date + start_time, '2000-01-01'::date + end_time) with &&
  );

create table public.provider_unavailable_periods (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.provider_profiles (id) on delete cascade,
  period tstzrange not null check (not isempty(period) and lower(period) is not null and upper(period) is not null),
  reason_type text not null check (reason_type in ('HOLIDAY', 'LEAVE', 'OTHER')),
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);
create index provider_unavailable_periods_idx on public.provider_unavailable_periods using gist (provider_id, period);

-- ---------------------------------------------------------------------------
-- Verification (private)
-- ---------------------------------------------------------------------------
create table public.verification_applications (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.provider_profiles (id) on delete restrict,
  status public.verification_status not null default 'DRAFT',
  id_document_type text check (id_document_type in ('CITIZENSHIP', 'PASSPORT', 'DRIVING_LICENCE', 'NATIONAL_ID')),
  id_number_last4 text check (id_number_last4 ~ '^[0-9A-Za-z]{4}$'),
  address_local_level_id integer references public.local_levels (id),
  address_ward smallint check (address_ward between 1 and 40),
  address_tole text check (char_length(address_tole) <= 120),
  qualifications_summary text check (char_length(qualifications_summary) <= 2000),
  references_summary text check (char_length(references_summary) <= 2000),
  provider_response text check (char_length(provider_response) <= 2000),
  info_request_message text check (char_length(info_request_message) <= 2000),
  decision_reason text check (char_length(decision_reason) <= 2000),
  submitted_at timestamptz,
  decided_at timestamptz,
  decided_by uuid references public.profiles (id),
  reviewer_id uuid references public.profiles (id),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index verification_applications_provider_id_idx on public.verification_applications (provider_id);
create index verification_applications_status_idx on public.verification_applications (status, submitted_at);
-- At most one open application per provider.
create unique index verification_applications_one_open_key on public.verification_applications (provider_id)
  where status in ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'ADDITIONAL_INFORMATION_REQUIRED');
create trigger verification_applications_set_updated_at before update on public.verification_applications
  for each row execute function private.set_updated_at();

create table public.verification_documents (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.verification_applications (id) on delete restrict,
  provider_id uuid not null references public.provider_profiles (id) on delete restrict,
  credential_type public.credential_type not null,
  storage_path text not null unique check (char_length(storage_path) <= 300),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 10485760),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  original_filename text check (char_length(original_filename) <= 200),
  uploaded_at timestamptz not null default now(),
  purged_at timestamptz
);
create index verification_documents_application_id_idx on public.verification_documents (application_id);
create index verification_documents_provider_id_idx on public.verification_documents (provider_id);

-- Keep the denormalised provider_id consistent with the application.
create function private.verification_documents_check_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.verification_applications a
    where a.id = new.application_id and a.provider_id = new.provider_id
  ) then
    perform private.fail('DOCUMENT_OWNER_MISMATCH');
  end if;
  if new.storage_path not like new.provider_id::text || '/' || new.application_id::text || '/%' then
    perform private.fail('DOCUMENT_PATH_INVALID');
  end if;
  return new;
end;
$$;
create trigger verification_documents_check_owner before insert or update on public.verification_documents
  for each row execute function private.verification_documents_check_owner();

create table public.verification_credential_reviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.verification_applications (id) on delete restrict,
  credential_type public.credential_type not null,
  document_id uuid references public.verification_documents (id),
  result public.credential_review_result not null,
  public_label text check (char_length(public_label) <= 120),
  notes text check (char_length(notes) <= 2000),
  reviewed_by uuid not null references public.profiles (id),
  reviewed_at timestamptz not null default now()
);
create index verification_credential_reviews_application_idx on public.verification_credential_reviews (application_id);
create trigger verification_credential_reviews_append_only before update or delete on public.verification_credential_reviews
  for each row execute function private.prevent_mutation();

create table public.verification_status_history (
  id bigint generated always as identity primary key,
  application_id uuid not null references public.verification_applications (id),
  provider_id uuid not null references public.provider_profiles (id),
  previous_status public.verification_status,
  new_status public.verification_status not null,
  actor_id uuid references public.profiles (id),
  reason text,
  request_id text,
  created_at timestamptz not null default now()
);
create index verification_status_history_application_idx on public.verification_status_history (application_id, created_at);
create trigger verification_status_history_append_only before update or delete on public.verification_status_history
  for each row execute function private.prevent_mutation();

-- Public projection of verified claims. Written only by admin_decide_verification().
create table public.provider_credentials (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.provider_profiles (id) on delete cascade,
  credential_type public.credential_type not null,
  label text not null check (char_length(label) between 3 and 120),
  verification_application_id uuid not null references public.verification_applications (id),
  verified_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  revoked_reason text
);
create index provider_credentials_provider_idx on public.provider_credentials (provider_id);
create unique index provider_credentials_one_active_per_type on public.provider_credentials (provider_id, credential_type, label)
  where revoked_at is null;

-- ---------------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------------
create table public.customer_profiles (
  id uuid primary key references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles (id) on delete cascade,
  label text not null default 'Home' check (char_length(label) between 1 and 40),
  local_level_id integer not null references public.local_levels (id),
  ward smallint check (ward between 1 and 40),
  tole_street text check (char_length(tole_street) <= 160),
  landmark text check (char_length(landmark) <= 160),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index customer_addresses_customer_id_idx on public.customer_addresses (customer_id);
create unique index customer_addresses_one_default on public.customer_addresses (customer_id) where is_default;
create trigger customer_addresses_set_updated_at before update on public.customer_addresses
  for each row execute function private.set_updated_at();

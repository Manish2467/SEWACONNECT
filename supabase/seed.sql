-- =============================================================================
-- DEVELOPMENT-ONLY SEED. Never run against production (DATABASE_DESIGN.md §8).
--
-- * A representative sample of local levels (the full 753 arrive via a verified
--   data migration, risk R2). Ward counts are included only where known.
-- * Demo providers, services, bookings and reviews, all flagged is_demo = true
--   and named "Demo …". Demo verification records are labelled as demo data.
-- * Demo accounts have NO password and cannot sign in.
-- * No staff/admin accounts. Use `pnpm bootstrap:super-admin` (see docs).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Local levels (sample across all 7 provinces, every type)
-- ---------------------------------------------------------------------------
insert into public.local_levels (district_id, type, slug, name_en, name_ne, ward_count) values
  -- Metropolitan cities (6)
  (305, 'METROPOLITAN', 'kathmandu', 'Kathmandu Metropolitan City', 'काठमाडौं महानगरपालिका', 32),
  (307, 'METROPOLITAN', 'lalitpur', 'Lalitpur Metropolitan City', 'ललितपुर महानगरपालिका', 29),
  (302, 'METROPOLITAN', 'bharatpur', 'Bharatpur Metropolitan City', 'भरतपुर महानगरपालिका', 29),
  (403, 'METROPOLITAN', 'pokhara', 'Pokhara Metropolitan City', 'पोखरा महानगरपालिका', 33),
  (106, 'METROPOLITAN', 'biratnagar', 'Biratnagar Metropolitan City', 'विराटनगर महानगरपालिका', 19),
  (204, 'METROPOLITAN', 'birgunj', 'Birgunj Metropolitan City', 'वीरगञ्ज महानगरपालिका', 32),
  -- Sub-metropolitan cities (11)
  (111, 'SUB_METROPOLITAN', 'dharan', 'Dharan Sub-Metropolitan City', 'धरान उपमहानगरपालिका', null),
  (111, 'SUB_METROPOLITAN', 'itahari', 'Itahari Sub-Metropolitan City', 'इटहरी उपमहानगरपालिका', null),
  (202, 'SUB_METROPOLITAN', 'janakpur', 'Janakpur Sub-Metropolitan City', 'जनकपुर उपमहानगरपालिका', null),
  (308, 'SUB_METROPOLITAN', 'hetauda', 'Hetauda Sub-Metropolitan City', 'हेटौंडा उपमहानगरपालिका', null),
  (512, 'SUB_METROPOLITAN', 'butwal', 'Butwal Sub-Metropolitan City', 'बुटवल उपमहानगरपालिका', null),
  (504, 'SUB_METROPOLITAN', 'ghorahi', 'Ghorahi Sub-Metropolitan City', 'घोराही उपमहानगरपालिका', null),
  (504, 'SUB_METROPOLITAN', 'tulsipur', 'Tulsipur Sub-Metropolitan City', 'तुलसीपुर उपमहानगरपालिका', null),
  (502, 'SUB_METROPOLITAN', 'nepalgunj', 'Nepalgunj Sub-Metropolitan City', 'नेपालगञ्ज उपमहानगरपालिका', null),
  (708, 'SUB_METROPOLITAN', 'dhangadhi', 'Dhangadhi Sub-Metropolitan City', 'धनगढी उपमहानगरपालिका', null),
  (201, 'SUB_METROPOLITAN', 'kalaiya', 'Kalaiya Sub-Metropolitan City', 'कलैया उपमहानगरपालिका', null),
  (201, 'SUB_METROPOLITAN', 'jitpur-simara', 'Jitpur Simara Sub-Metropolitan City', 'जीतपुर सिमरा उपमहानगरपालिका', null),
  -- Municipalities
  (301, 'MUNICIPALITY', 'bhaktapur', 'Bhaktapur Municipality', 'भक्तपुर नगरपालिका', null),
  (301, 'MUNICIPALITY', 'madhyapur-thimi', 'Madhyapur Thimi Municipality', 'मध्यपुर थिमी नगरपालिका', null),
  (305, 'MUNICIPALITY', 'budhanilkantha', 'Budhanilkantha Municipality', 'बूढानीलकण्ठ नगरपालिका', null),
  (305, 'MUNICIPALITY', 'kirtipur', 'Kirtipur Municipality', 'कीर्तिपुर नगरपालिका', null),
  (305, 'MUNICIPALITY', 'tokha', 'Tokha Municipality', 'टोखा नगरपालिका', null),
  (305, 'MUNICIPALITY', 'chandragiri', 'Chandragiri Municipality', 'चन्द्रागिरि नगरपालिका', null),
  (307, 'MUNICIPALITY', 'godawari', 'Godawari Municipality', 'गोदावरी नगरपालिका', null),
  (307, 'MUNICIPALITY', 'mahalaxmi', 'Mahalaxmi Municipality', 'महालक्ष्मी नगरपालिका', null),
  (306, 'MUNICIPALITY', 'banepa', 'Banepa Municipality', 'बनेपा नगरपालिका', null),
  (306, 'MUNICIPALITY', 'dhulikhel', 'Dhulikhel Municipality', 'धुलिखेल नगरपालिका', null),
  (104, 'MUNICIPALITY', 'damak', 'Damak Municipality', 'दमक नगरपालिका', null),
  (104, 'MUNICIPALITY', 'mechinagar', 'Mechinagar Municipality', 'मेचीनगर नगरपालिका', null),
  (609, 'MUNICIPALITY', 'birendranagar', 'Birendranagar Municipality', 'वीरेन्द्रनगर नगरपालिका', null),
  (709, 'MUNICIPALITY', 'bhimdatta', 'Bhimdatta Municipality', 'भीमदत्त नगरपालिका', null),
  (509, 'MUNICIPALITY', 'tansen', 'Tansen Municipality', 'तानसेन नगरपालिका', null),
  (512, 'MUNICIPALITY', 'siddharthanagar', 'Siddharthanagar Municipality', 'सिद्धार्थनगर नगरपालिका', null),
  (402, 'MUNICIPALITY', 'gorkha', 'Gorkha Municipality', 'गोरखा नगरपालिका', null),
  (404, 'MUNICIPALITY', 'besishahar', 'Besishahar Municipality', 'बेसीशहर नगरपालिका', null),
  -- Rural municipalities
  (307, 'RURAL_MUNICIPALITY', 'konjyosom', 'Konjyosom Rural Municipality', 'कोन्ज्योसोम गाउँपालिका', null),
  (307, 'RURAL_MUNICIPALITY', 'bagmati', 'Bagmati Rural Municipality', 'बागमती गाउँपालिका', null),
  (403, 'RURAL_MUNICIPALITY', 'annapurna', 'Annapurna Rural Municipality', 'अन्नपूर्ण गाउँपालिका', null),
  (403, 'RURAL_MUNICIPALITY', 'madi', 'Madi Rural Municipality', 'मादी गाउँपालिका', null);

insert into public.wards (local_level_id, number)
select ll.id, n
from public.local_levels ll
cross join lateral generate_series(1, ll.ward_count) as n
where ll.ward_count is not null;

-- ---------------------------------------------------------------------------
-- Demo accounts (no password; cannot sign in)
-- ---------------------------------------------------------------------------
create temporary table demo_people (
  id uuid, email text, full_name text, role text, category_slug text, public_name text,
  local_slug text, years smallint, pricing public.pricing_type, price numeric, headline text
) on commit drop;

insert into demo_people values
  ('d0000000-0000-4000-8000-000000000001', 'demo.electrician@example.invalid', 'Demo Provider A', 'PROVIDER', 'electrician', 'Demo Electrician (Kathmandu)', 'kathmandu', 8, 'STARTING_FROM', 800, 'House wiring and electrical repairs'),
  ('d0000000-0000-4000-8000-000000000002', 'demo.plumber@example.invalid', 'Demo Provider B', 'PROVIDER', 'plumber', 'Demo Plumber (Lalitpur)', 'lalitpur', 5, 'HOURLY', 600, 'Leak repairs and bathroom fittings'),
  ('d0000000-0000-4000-8000-000000000003', 'demo.cleaning@example.invalid', 'Demo Provider C', 'PROVIDER', 'home-cleaning', 'Demo Home Cleaning (Kathmandu)', 'kathmandu', 3, 'FIXED', 2500, 'Deep cleaning for apartments'),
  ('d0000000-0000-4000-8000-000000000004', 'demo.ac@example.invalid', 'Demo Provider D', 'PROVIDER', 'ac-repair', 'Demo AC Repair (Pokhara)', 'pokhara', 6, 'REQUIRES_INSPECTION', null, 'AC servicing and gas refill'),
  ('d0000000-0000-4000-8000-000000000005', 'demo.carpenter@example.invalid', 'Demo Provider E', 'PROVIDER', 'carpenter', 'Demo Carpenter (Bhaktapur)', 'bhaktapur', 12, 'CUSTOM_QUOTE', null, 'Custom furniture and repairs'),
  ('d0000000-0000-4000-8000-000000000006', 'demo.painter@example.invalid', 'Demo Provider F', 'PROVIDER', 'painting', 'Demo Painter (Biratnagar)', 'biratnagar', 4, 'STARTING_FROM', 1500, 'Interior and exterior painting'),
  ('d0000000-0000-4000-8000-000000000007', 'demo.it@example.invalid', 'Demo Provider G', 'PROVIDER', 'computer-it-repair', 'Demo IT Repair (Butwal)', 'butwal', 7, 'FIXED', 1000, 'Laptop and network troubleshooting'),
  ('d0000000-0000-4000-8000-000000000008', 'demo.pending@example.invalid', 'Demo Provider H', 'PROVIDER', 'electrician', 'Demo Pending Provider (Dharan)', 'dharan', 2, 'HOURLY', 500, 'Awaiting verification (demo)'),
  ('c0000000-0000-4000-8000-000000000001', 'demo.customer1@example.invalid', 'Demo Customer One', 'CUSTOMER', null, null, 'kathmandu', null, null, null, null),
  ('c0000000-0000-4000-8000-000000000002', 'demo.customer2@example.invalid', 'Demo Customer Two', 'CUSTOMER', null, null, 'lalitpur', null, null, null, null);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', d.id, 'authenticated', 'authenticated', d.email, null, now(),
  '{"provider": "email", "providers": ["email"]}'::jsonb,
  jsonb_build_object('full_name', d.full_name, 'signup_role', d.role, 'public_name', d.public_name),
  now() - interval '60 days', now(), '', '', '', ''
from demo_people d;

update public.profiles p set is_demo = true, local_level_id = ll.id
from demo_people d
join public.local_levels ll on ll.slug = d.local_slug
where p.id = d.id;

-- Provider details
update public.provider_profiles pp set
  is_demo = true,
  headline = d.headline,
  bio = 'This is a demonstration profile for development. It does not represent a real person or business.',
  years_experience = d.years,
  languages = array['Nepali', 'English'],
  primary_category_id = c.id,
  base_local_level_id = ll.id,
  onboarding_step = 7
from demo_people d
join public.service_categories c on c.slug = d.category_slug
join public.local_levels ll on ll.slug = d.local_slug
where pp.id = d.id;

insert into public.provider_services (provider_id, category_id, title, description, pricing_type, price_amount, price_unit, is_demo)
select d.id, c.id, d.headline, 'Demo service listing for development.', d.pricing, d.price,
  case when d.pricing = 'HOURLY' then 'per hour' end, true
from demo_people d
join public.service_categories c on c.slug = d.category_slug
where d.role = 'PROVIDER';

insert into public.provider_service_areas (provider_id, local_level_id)
select d.id, ll.id from demo_people d join public.local_levels ll on ll.slug = d.local_slug where d.role = 'PROVIDER';
-- The Kathmandu demo electrician also serves Lalitpur and Bhaktapur.
insert into public.provider_service_areas (provider_id, local_level_id)
select 'd0000000-0000-4000-8000-000000000001', id from public.local_levels where slug in ('lalitpur', 'bhaktapur')
on conflict do nothing;

-- Sunday–Friday 09:00–13:00 and 14:00–18:00 (Saturday is the weekly holiday in Nepal).
insert into public.provider_availability (provider_id, day_of_week, start_time, end_time)
select d.id, dow, w.s, w.e
from demo_people d
cross join generate_series(0, 5) as dow
cross join (values (time '09:00', time '13:00'), (time '14:00', time '18:00')) as w(s, e)
where d.role = 'PROVIDER';

-- Demo verification: approved for A–G, submitted for H. Labelled as demo data.
insert into public.verification_applications (id, provider_id, status, id_document_type, id_number_last4,
  address_local_level_id, submitted_at, decided_at, decision_reason)
select gen_random_uuid(), d.id,
  case when d.id = 'd0000000-0000-4000-8000-000000000008' then 'SUBMITTED'::public.verification_status else 'APPROVED' end,
  'CITIZENSHIP', '0000', ll.id, now() - interval '40 days',
  case when d.id = 'd0000000-0000-4000-8000-000000000008' then null else now() - interval '35 days' end,
  case when d.id = 'd0000000-0000-4000-8000-000000000008' then null else 'Demo data: no real documents were reviewed.' end
from demo_people d join public.local_levels ll on ll.slug = d.local_slug
where d.role = 'PROVIDER';

insert into public.provider_credentials (provider_id, credential_type, label, verification_application_id, verified_at)
select va.provider_id, 'IDENTITY', 'Identity document reviewed (demo data)', va.id, now() - interval '35 days'
from public.verification_applications va
where va.status = 'APPROVED' and va.provider_id in (select id from demo_people);

update public.provider_profiles set status = 'ACTIVE', approved_at = now() - interval '35 days'
where id in (select provider_id from public.verification_applications where status = 'APPROVED')
  and is_demo;
update public.provider_profiles set status = 'PENDING_VERIFICATION'
where id = 'd0000000-0000-4000-8000-000000000008';

-- ---------------------------------------------------------------------------
-- Demo bookings and reviews
-- ---------------------------------------------------------------------------
insert into public.bookings (id, reference, customer_id, provider_id, provider_service_id, category_id, status,
  description, local_level_id, requested_slot, completed_at, completion_confirmed_by, created_at, is_demo)
select b.id, b.ref, b.customer, ps.provider_id, ps.id, ps.category_id, b.status::public.booking_status,
  b.description, ll.id, tstzrange(b.slot_start, b.slot_start + interval '2 hours'),
  case when b.status = 'COMPLETED' then b.slot_start + interval '3 hours' end,
  case when b.status = 'COMPLETED' then 'CUSTOMER'::public.booking_actor end,
  b.created, true
from (values
  ('b0000000-0000-4000-8000-000000000001'::uuid, 'SC-000001-DEMO1', 'c0000000-0000-4000-8000-000000000001'::uuid,
   'd0000000-0000-4000-8000-000000000001'::uuid, 'COMPLETED', 'Demo: replace two faulty switches in the kitchen.',
   'kathmandu', date_trunc('day', now() - interval '20 days') + interval '4 hours 15 minutes', now() - interval '25 days'),
  ('b0000000-0000-4000-8000-000000000002'::uuid, 'SC-000002-DEMO2', 'c0000000-0000-4000-8000-000000000002'::uuid,
   'd0000000-0000-4000-8000-000000000002'::uuid, 'COMPLETED', 'Demo: fix a leaking bathroom tap.',
   'lalitpur', date_trunc('day', now() - interval '10 days') + interval '5 hours 15 minutes', now() - interval '12 days'),
  ('b0000000-0000-4000-8000-000000000003'::uuid, 'SC-000003-DEMO3', 'c0000000-0000-4000-8000-000000000001'::uuid,
   'd0000000-0000-4000-8000-000000000003'::uuid, 'PENDING', 'Demo: deep clean a two-bedroom flat.',
   'kathmandu', date_trunc('day', now() + interval '5 days') + interval '4 hours 15 minutes', now() - interval '1 day')
) as b(id, ref, customer, provider, status, description, local_slug, slot_start, created)
join public.provider_services ps on ps.provider_id = b.provider
join public.local_levels ll on ll.slug = b.local_slug;

insert into public.booking_private_details (booking_id, address_line, contact_phone)
select id, 'Demo address (not real)', '+9779800000000' from public.bookings where is_demo;

insert into public.booking_status_history (booking_id, from_status, to_status, action, actor_type, created_at)
select id, null, 'PENDING', 'CREATE', 'CUSTOMER', created_at from public.bookings where is_demo;
insert into public.booking_status_history (booking_id, from_status, to_status, action, actor_type, created_at)
select id, 'PENDING', 'COMPLETED', 'SEED_SHORTCUT', 'SYSTEM', completed_at from public.bookings where is_demo and status = 'COMPLETED';

insert into public.reviews (booking_id, provider_id, customer_id, rating, body, is_demo, created_at)
select b.id, b.provider_id, b.customer_id, r.rating, r.body, true, b.completed_at + interval '1 day'
from public.bookings b
join (values
  ('b0000000-0000-4000-8000-000000000001'::uuid, 5::smallint, 'Demo review: arrived on time and explained the work clearly.'),
  ('b0000000-0000-4000-8000-000000000002'::uuid, 4::smallint, 'Demo review: fixed the leak quickly, slightly later than planned.')
) as r(booking_id, rating, body) on r.booking_id = b.id;

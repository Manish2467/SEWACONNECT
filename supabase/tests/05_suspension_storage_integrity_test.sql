begin;
\ir _helpers.psql
select plan(17);

select tests.create_bookable_provider('susp.prov@test.local') as prov \gset
select tests.create_user('susp.cust@test.local') as cust \gset
select tests.create_user('cs@test.local') as cs \gset
select tests.make_staff(:'cs', 'ADMIN');
select tests.create_user('modr@test.local') as modr \gset
select tests.make_staff(:'modr', 'MODERATOR');
select tests.service_of(:'prov') as svc \gset
select tests.kathmandu() as ktm \gset

-- Moderators cannot suspend (no customers.manage).
select tests.authenticate_as(:'modr', 'aal2');
select throws_ok(format($$select public.admin_set_account_status(%L, 'SUSPENDED', 'Abusive behaviour reported')$$, :'cust'),
  'P0001', 'SC:FORBIDDEN', 'moderator cannot suspend accounts');
select tests.clear_authentication();

select tests.authenticate_as(:'cs', 'aal2');
select throws_ok(format($$select public.admin_set_account_status(%L, 'SUSPENDED', 'short')$$, :'cust'),
  'P0001', 'SC:REASON_REQUIRED', 'suspension requires a meaningful reason');
select lives_ok(format($$select public.admin_set_account_status(%L, 'SUSPENDED', 'Repeated no-shows reported by providers')$$, :'cust'),
  'admin suspends customer');
select lives_ok(format($$select public.admin_set_account_status(%L, 'SUSPENDED', 'Under investigation for complaint')$$, :'prov'),
  'admin suspends provider');
select tests.clear_authentication();

select is((select status::text from public.provider_profiles where id = :'prov'), 'SUSPENDED', 'provider profile suspended');
select is((select count(*)::int from public.admin_audit_logs where action = 'accounts.suspend'), 2, 'suspensions audited');

-- S8: suspended users cannot act.
select tests.authenticate_as(:'cust');
select throws_ok(format($$select * from public.create_booking_request(%L, 'Need an electrician today', null, null, %s, null,
  'Somewhere', null, '+9779800000003', %L, %L)$$, :'svc', :'ktm', tests.slot_start(3, 10), tests.slot_start(3, 11)),
  'P0001', 'SC:ACCOUNT_SUSPENDED', 'S8: suspended customer cannot book');
update public.profiles set full_name = 'Changed While Suspended' where id = auth.uid();
select isnt((select full_name from public.profiles where id = :'cust'), 'Changed While Suspended',
  'S8: suspended customer cannot edit profile');
select tests.clear_authentication();

-- Rule 12: suspended providers are hidden and not bookable.
select tests.authenticate_anon();
select is((select count(*)::int from public.provider_profiles where id = :'prov'), 0, 'suspended provider hidden from public');
select is((select count(*)::int from public.provider_services where provider_id = :'prov'), 0, 'their services are hidden too');
select tests.clear_authentication();

-- Reactivation restores ACTIVE only if a valid identity credential exists (none here → ONBOARDING).
select tests.authenticate_as(:'cs', 'aal2');
select public.admin_set_account_status(:'prov', 'ACTIVE', 'Investigation closed, no fault found');
select tests.clear_authentication();
select is((select status::text from public.provider_profiles where id = :'prov'), 'ONBOARDING',
  'reactivated provider without verified identity returns to ONBOARDING');

-- Storage: anonymous and other users cannot list private verification files.
insert into storage.objects (bucket_id, name, owner_id) values
  ('verification-documents', :'prov' || '/app/id.webp', :'prov');
select tests.authenticate_anon();
select is((select count(*)::int from storage.objects where bucket_id = 'verification-documents'), 0,
  'anon sees no verification files');
select tests.clear_authentication();
select tests.create_user('other.prov@test.local', 'PROVIDER') as other \gset
select tests.authenticate_as(:'other');
select is((select count(*)::int from storage.objects where bucket_id = 'verification-documents'), 0,
  'S4: another provider sees no verification files');
select tests.clear_authentication();
select tests.authenticate_as(:'prov');
select is((select count(*)::int from storage.objects where bucket_id = 'verification-documents'), 1,
  'owner sees own verification file');
select tests.clear_authentication();

-- Reviews: rating is immutable; reviews cannot be deleted (rule 11).
select tests.create_user('rv.cust@test.local') as rvc \gset
insert into public.bookings (id, reference, customer_id, provider_id, provider_service_id, category_id, status, description,
  local_level_id, requested_slot, created_at)
select gen_random_uuid(), 'SC-000000-TEST1', :'rvc', :'prov', :'svc', category_id, 'COMPLETED', 'Completed test booking',
  :ktm, tstzrange(now() - interval '2 days', now() - interval '2 days' + interval '1 hour'), now() - interval '3 days'
from public.provider_services where id = :'svc'
returning id as rb \gset
insert into public.reviews (booking_id, provider_id, customer_id, rating, body) values (:'rb', :'prov', :'rvc', 5, 'Great work overall');
select throws_ok(format($$update public.reviews set rating = 1 where booking_id = %L$$, :'rb'), 'P0001', 'SC:REVIEW_IMMUTABLE',
  'rule 11: nobody (not even the owner role) can rewrite a rating');
select throws_ok(format($$insert into public.reviews (booking_id, provider_id, customer_id, rating, body)
  values (%L, %L, %L, 4, 'Second review attempt')$$, :'rb', :'prov', :'rvc'), '23505', null, 'one review per booking');

-- Payments: a gateway payment cannot be SUCCESS without verification.
select throws_ok($$insert into public.payments (amount, method, status, source, gateway) values (500, 'ESEWA', 'SUCCESS', 'GATEWAY', 'esewa')$$,
  '23514', null, 'no unverified gateway success (no fake payment success)');

select * from finish();
rollback;

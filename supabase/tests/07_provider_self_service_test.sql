begin;
\ir _helpers.psql
select plan(15);

select tests.create_user('self.a@test.local', 'PROVIDER') as pa \gset
select tests.create_user('self.b@test.local', 'PROVIDER') as pb \gset
select tests.create_user('self.cust@test.local') as cust \gset
select tests.kathmandu() as ktm \gset
select id as lalitpur from public.local_levels where slug = 'lalitpur' \gset

-- Service areas
select tests.authenticate_as(:'pa');
select is(public.set_provider_service_areas(array[:ktm, :lalitpur, :ktm]), 2, 'service areas saved (duplicates collapsed)');
select is(public.set_provider_service_areas(array[:lalitpur]), 1, 'replacing the set removes areas not listed');
select is((select array_agg(local_level_id) from public.provider_service_areas where provider_id = :'pa'), array[:lalitpur], 'only the new set remains');
select throws_ok($$select public.set_provider_service_areas('{}')$$, 'P0001', 'SC:VALIDATION_ERROR', 'at least one area required');
select throws_ok($$select public.set_provider_service_areas(array[999999])$$, 'P0001', 'SC:VALIDATION_ERROR', 'unknown locations rejected');

-- Weekly schedule
select is(public.set_provider_availability('[{"day":0,"start":"09:00","end":"13:00"},{"day":0,"start":"14:00","end":"18:00"}]'), 2, 'two windows with a break saved');
select throws_ok($$select public.set_provider_availability('[{"day":1,"start":"09:00","end":"13:00"},{"day":1,"start":"12:00","end":"15:00"}]')$$,
  'P0001', 'SC:OVERLAPPING_HOURS', 'overlapping windows rejected');
select is((select count(*)::int from public.provider_availability where provider_id = :'pa'), 2, 'failed save leaves the previous schedule intact');
select throws_ok($$select public.set_provider_availability('[{"day":2,"start":"18:00","end":"09:00"}]')$$,
  'P0001', 'SC:VALIDATION_ERROR', 'end before start rejected');
select tests.clear_authentication();

-- Isolation: provider B cannot change A's data, customers cannot use provider RPCs
select tests.authenticate_as(:'pb');
select public.set_provider_service_areas(array[:ktm]);
select is((select count(*)::int from public.provider_service_areas where provider_id = :'pa'), 0, 'provider B cannot even see A''s areas');
select tests.clear_authentication();
select is((select array_agg(local_level_id) from public.provider_service_areas where provider_id = :'pa'), array[:lalitpur], 'A''s areas unchanged by B');

select tests.authenticate_as(:'cust');
select throws_ok($$select public.set_provider_availability('[]')$$, 'P0001', 'SC:FORBIDDEN', 'customers cannot set working hours');
select tests.clear_authentication();

-- Verified-name re-review
with app as (insert into public.verification_applications (provider_id, status) values (:'pa', 'APPROVED') returning id)
insert into public.provider_credentials (provider_id, credential_type, label, verification_application_id)
select :'pa', 'IDENTITY', 'Identity document reviewed', id from app;
update public.provider_profiles set status = 'ACTIVE' where id = :'pa';
select tests.authenticate_as(:'pa');
update public.profiles set full_name = 'Completely Different Name' where id = auth.uid();
select tests.clear_authentication();
select is((select status::text from public.provider_profiles where id = :'pa'), 'ONBOARDING', 'name change takes a verified provider offline');
select ok(exists (select 1 from public.admin_audit_logs where action = 'verification.rereview_required' and target_id = :'pa'),
  're-review is audited');

-- Quarantine bucket is not readable by clients
insert into storage.objects (bucket_id, name, owner_id) values ('incoming', :'pa' || '/x', :'pa');
select tests.authenticate_as(:'pa');
select is((select count(*)::int from storage.objects where bucket_id = 'incoming'), 0, 'quarantine uploads are invisible to clients (even the uploader)');
select tests.clear_authentication();

select * from finish();
rollback;

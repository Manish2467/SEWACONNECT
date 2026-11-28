begin;
\ir _helpers.psql
select plan(9);

select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity),
  0, 'RLS is enabled on every public table');

select is(
  (select count(*)::int from information_schema.role_table_grants
   where table_schema = 'public' and grantee = 'anon' and privilege_type <> 'SELECT'),
  0, 'anon has no write privileges on any table');

select is(
  (select count(*)::int from information_schema.role_table_grants
   where table_schema = 'public' and grantee = 'authenticated' and table_name in ('user_roles', 'bookings', 'reviews', 'admin_audit_logs', 'verification_documents', 'booking_status_history')
     and privilege_type in ('INSERT', 'UPDATE', 'DELETE')),
  0, 'authenticated cannot write roles, bookings, reviews, audit logs, documents or booking history directly');

select is(
  (select count(*)::int from information_schema.role_table_grants
   where table_schema = 'public' and table_name = 'notification_outbox' and grantee in ('anon', 'authenticated')),
  0, 'clients have no access to the notification outbox');

select is((select count(*)::int from public.admin_permissions), 23, 'permission catalogue has 23 permissions');
select is((select count(*)::int from public.provinces), 7, '7 provinces');
select is((select count(*)::int from public.districts), 77, '77 districts');
select is((select count(*)::int from public.service_categories), 12, '12 initial categories');

-- S12: append-only tables reject UPDATE/DELETE even for the table owner.
insert into public.admin_audit_logs (action, target_type) values ('test.event', 'TEST');
select throws_ok(
  $$delete from public.admin_audit_logs where action = 'test.event'$$,
  'P0001', null, 'audit log rows cannot be deleted, even by the owner role');

select * from finish();
rollback;

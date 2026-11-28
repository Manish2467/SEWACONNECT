begin;
\ir _helpers.psql
select plan(20);

-- Signup trigger
select tests.create_user('alice@test.local', 'CUSTOMER') as alice \gset
select tests.create_user('bob@test.local', 'CUSTOMER') as bob \gset
select tests.create_user('mallory@test.local', 'ADMIN') as mallory \gset
select tests.create_user('pat@test.local', 'PROVIDER') as pat \gset

select is((select array_agg(role)::text from public.user_roles where user_id = :'alice'), '{CUSTOMER}', 'customer signup gets CUSTOMER');
select ok(exists (select 1 from public.customer_profiles where id = :'alice'), 'customer profile created');
select is((select array_agg(role)::text from public.user_roles where user_id = :'mallory'), '{CUSTOMER}',
  'S6: signup metadata cannot request a staff role');
select is((select status::text from public.provider_profiles where id = :'pat'), 'ONBOARDING', 'provider starts ONBOARDING, not bookable');
select ok((select slug from public.provider_profiles where id = :'pat') is not null, 'provider slug generated');

-- Profiles isolation and column guards
select tests.authenticate_as(:'alice');
select is((select count(*)::int from public.profiles), 1, 'customer sees only own profile');
select lives_ok($$update public.profiles set full_name = 'Alice Updated' where id = auth.uid()$$, 'can update own name');
select throws_ok($$update public.profiles set status = 'ACTIVE' where id = auth.uid()$$, '42501', null,
  'S6: cannot change own account status');
select throws_ok($$update public.profiles set email = 'x@y.z' where id = auth.uid()$$, '42501', null, 'cannot change email column');
select throws_ok($$insert into public.user_roles (user_id, role) values (auth.uid(), 'SUPER_ADMIN')$$, '42501', null,
  'S6: cannot grant self a role');
select is((select count(*)::int from public.user_roles), 1, 'sees only own roles');
select is(public.has_permission('dashboard.read'), false, 'customer has no staff permission');
select tests.clear_authentication();

-- Staff and AAL2
select tests.create_user('sue@test.local') as sue \gset
select tests.make_staff(:'sue', 'SUPER_ADMIN');
select tests.create_user('mod@test.local') as moderator \gset
select tests.make_staff(:'moderator', 'MODERATOR');

select tests.authenticate_as(:'sue', 'aal1');
select is(public.has_permission('admins.manage'), false, 'D-2: staff permissions require an AAL2 (MFA) session');
select tests.authenticate_as(:'sue', 'aal2');
select is(public.has_permission('admins.manage'), true, 'super admin with AAL2 has admins.manage');
select throws_ok(format($$select public.admin_set_role(%L, 'ADMIN', true, 'self promotion test')$$, :'sue'),
  'P0001', 'SC:FORBIDDEN', 'cannot change own roles');
select throws_ok(format($$select public.admin_set_role(%L, 'ADMIN', true, 'staff and provider test')$$, :'pat'),
  'P0001', 'SC:STAFF_CANNOT_BE_PROVIDER', 'D-10: providers cannot be given staff roles');
select lives_ok(format($$select public.admin_set_role(%L, 'ADMIN', true, 'promote bob for testing')$$, :'bob'),
  'super admin can grant ADMIN');
select tests.clear_authentication();
select is((select count(*)::int from public.role_change_history where user_id = :'bob'), 1, 'role change recorded in history');
select is((select count(*)::int from public.admin_audit_logs where action = 'admins.grant_role' and target_id = :'bob'),
  1, 'role change audited');

-- S3: moderator cannot perform super-admin actions
select tests.authenticate_as(:'moderator', 'aal2');
select throws_ok(format($$select public.admin_set_role(%L, 'ADMIN', true, 'moderator escalation')$$, :'alice'),
  'P0001', 'SC:FORBIDDEN', 'S3: moderator cannot grant roles');
select tests.clear_authentication();

select * from finish();
rollback;

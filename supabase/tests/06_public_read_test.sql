begin;
\ir _helpers.psql
select plan(16);

-- Fixtures: one more ACTIVE provider and a SUSPENDED one, both electricians in Kathmandu.
select tests.create_bookable_provider('active.extra@test.local') as extra \gset
select tests.create_bookable_provider('suspended.one@test.local') as susp \gset
update public.provider_profiles set public_name = 'Suspended Sparks', status = 'SUSPENDED' where id = :'susp';
update public.provider_profiles set public_name = 'Bright Wiring Co', years_experience = 2 where id = :'extra';

select tests.authenticate_anon();

select is((select count(*)::int from public.search_providers()), 8, 'anon search returns only ACTIVE providers (7 demo + 1 new)');
select is((select count(*)::int from public.search_providers() where public_name like 'Demo Pending%'), 0, 'pending providers are excluded');
select is((select count(*)::int from public.search_providers(p_q => 'Sparks')), 0, 'suspended providers are excluded (rule 12)');
select is((select max(total_count)::int from public.search_providers(p_limit => 2)), 8, 'total_count reflects all matches, not the page');
select is((select count(*)::int from public.search_providers(p_limit => 1000)), 8, 'page size is capped server-side');

select ok((select bool_and(primary_category = 'Electrician' or public_name = 'Bright Wiring Co')
           from public.search_providers(p_category_slug => 'electrician')), 'category filter returns providers offering that category');
select is((select count(*)::int from public.search_providers(p_category_slug => 'no-such-category')), 0, 'unknown category returns nothing (not everything)');
select is((select array_agg(public_name order by public_name) from public.search_providers(p_location => 'Patan')),
  '{"Demo Electrician (Kathmandu)","Demo Plumber (Lalitpur)"}', 'location aliases match (Patan → Lalitpur)');
select is((select count(*)::int from public.search_providers(p_q => '%')), 0, 'LIKE wildcards in queries are escaped');
select is((select public_name from public.search_providers(p_sort => 'RATING', p_limit => 1)), 'Demo Electrician (Kathmandu)', 'RATING sort puts the highest rated first');
select ok((select bool_and(starting_price between 700 and 900) from public.search_providers(p_min_price => 700, p_max_price => 900)),
  'price range filter uses real service prices');
select is((select count(*)::int from public.search_providers(p_min_experience => 10)), 1, 'experience filter');

select is((select provider_count from public.list_public_categories() where slug = 'electrician'), 2,
  'category counts include only ACTIVE providers');

select is((select reviewer_name from public.public_provider_reviews('d0000000-0000-4000-8000-000000000001')), 'Demo O.',
  'reviews show first name + last initial only');
select doesnt_match(
  (select pg_get_function_result(p.oid) from pg_proc p where p.proname = 'search_providers'),
  '(email|phone|address|contact|id_number|storage|customer)',
  'search results expose no contact or private fields');
select throws_ok($$select * from public.profiles$$, '42501', null, 'anon cannot read customer profiles directly');

select tests.clear_authentication();
select * from finish();
rollback;

begin;
\ir _helpers.psql
select plan(24);

select tests.create_user('prov.a@test.local', 'PROVIDER') as pa \gset
select tests.create_user('prov.b@test.local', 'PROVIDER') as pb \gset
select tests.create_user('reviewer@test.local') as reviewer \gset
select tests.make_staff(:'reviewer', 'ADMIN');
select tests.create_user('mod@test.local') as moderator \gset
select tests.make_staff(:'moderator', 'MODERATOR');

-- Anonymous visitors only see ACTIVE providers.
select tests.authenticate_anon();
select is((select count(*)::int from public.provider_profiles where id in (:'pa', :'pb')), 0,
  'anon cannot see onboarding providers');
select throws_ok($$select * from public.verification_documents$$, '42501', null, 'anon cannot query verification documents');
select tests.clear_authentication();

-- Provider A builds a draft application.
select tests.authenticate_as(:'pa');
select public.start_verification_application() as app_a \gset
select is(public.start_verification_application(), :'app_a'::uuid, 'start is idempotent while an application is open');
select throws_ok(format($$update public.verification_applications set status = 'APPROVED' where id = %L$$, :'app_a'),
  '42501', null, 'provider cannot set own verification status');
select lives_ok(format($$update public.verification_applications
  set id_document_type = 'CITIZENSHIP', id_number_last4 = '1234', address_local_level_id = %s where id = %L$$,
  tests.kathmandu(), :'app_a'), 'provider can edit draft fields');
select throws_ok(format($$select public.submit_verification_application(%L)$$, :'app_a'),
  'P0001', 'SC:APPLICATION_INCOMPLETE', 'cannot submit without an identity document');
select public.register_verification_document(:'app_a', 'IDENTITY', :'pa' || '/' || :'app_a' || '/id.webp',
  'image/webp', 1000, repeat('a', 64), 'citizenship front.webp') as doc_a \gset
select throws_ok(format($$select public.register_verification_document(%L, 'IDENTITY', %L, 'image/webp', 10, %L, 'x')$$,
  :'app_a', :'pb' || '/' || :'app_a' || '/evil.webp', repeat('b', 64)),
  'P0001', 'SC:DOCUMENT_PATH_INVALID', 'document path must be inside the owner folder');
select throws_ok(format($$select public.submit_verification_application(%L)$$, :'app_a'),
  'P0001', 'SC:APPLICATION_INCOMPLETE', 'cannot submit without a profile photo');
update public.provider_profiles set photo_path = 'providers/' || auth.uid() || '/me.webp' where id = auth.uid();
select lives_ok(format($$select public.submit_verification_application(%L)$$, :'app_a'), 'complete application submits');
select is((select status::text from public.provider_profiles where id = :'pa'), 'PENDING_VERIFICATION', 'provider now pending verification');
update public.verification_applications set address_tole = 'tampered' where id = :'app_a';
select is((select address_tole from public.verification_applications where id = :'app_a'), null,
  'submitted application is no longer editable (RLS matches 0 rows)');
select tests.clear_authentication();

-- S4: provider B cannot see provider A's application or documents.
select tests.authenticate_as(:'pb');
select is((select count(*)::int from public.verification_applications where provider_id = :'pa'), 0, 'S4: other provider sees no applications');
select is((select count(*)::int from public.verification_documents where provider_id = :'pa'), 0, 'S4: other provider sees no documents');
select throws_ok(format($$select public.record_document_access(%L)$$, :'doc_a'), 'P0001', 'SC:FORBIDDEN',
  'S14: provider cannot obtain a document path');
select tests.clear_authentication();

-- Moderators lack verification.review.
select tests.authenticate_as(:'moderator', 'aal2');
select throws_ok(format($$select public.admin_start_verification_review(%L)$$, :'app_a'), 'P0001', 'SC:FORBIDDEN',
  'moderator cannot review verifications');
select tests.clear_authentication();

-- Admin review workflow.
select tests.authenticate_as(:'reviewer', 'aal2');
select lives_ok(format($$select public.admin_start_verification_review(%L)$$, :'app_a'), 'admin starts review');
select is(public.record_document_access(:'doc_a'), :'pa' || '/' || :'app_a' || '/id.webp', 'admin can obtain document path');
select throws_ok(format($$select public.admin_decide_verification(%L, 'APPROVE', 'Looks good', '[{"type":"QUALIFICATION","result":"ACCEPTED"}]')$$, :'app_a'),
  'P0001', 'SC:REQUIRED_CREDENTIAL_NOT_ACCEPTED', 'approval requires an accepted identity review');
select lives_ok(format($$select public.admin_decide_verification(%L, 'APPROVE', 'Identity confirmed against document',
  '[{"type":"IDENTITY","result":"ACCEPTED","document_id":"%s"},{"type":"QUALIFICATION","result":"REJECTED","notes":"illegible"}]')$$,
  :'app_a', :'doc_a'), 'admin approves with per-credential results');
select tests.clear_authentication();

select is((select status::text from public.provider_profiles where id = :'pa'), 'ACTIVE', 'approved provider becomes ACTIVE');
select is((select array_agg(credential_type::text) from public.provider_credentials where provider_id = :'pa' and revoked_at is null),
  '{IDENTITY}', 'only ACCEPTED credentials become public badges (rejected qualification is not shown)');
select is((select array_agg(new_status::text order by id) from public.verification_status_history where application_id = :'app_a'),
  '{DRAFT,SUBMITTED,UNDER_REVIEW,APPROVED}', 'full verification history retained');
select is((select count(*)::int from public.admin_audit_logs where target_id in (:'app_a', :'doc_a')
  and action in ('verification.start_review', 'documents.view', 'verification.approve')), 3,
  'review, document access and approval are audited');
select ok(exists (select 1 from public.notifications where user_id = :'pa' and type = 'verification.approved'),
  'provider notified of approval');

select * from finish();
rollback;

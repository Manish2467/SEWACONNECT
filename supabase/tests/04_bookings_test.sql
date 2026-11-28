begin;
\ir _helpers.psql
select plan(32);

select tests.create_bookable_provider('elec@test.local') as prov \gset
select tests.create_user('cust.a@test.local') as ca \gset
select tests.create_user('cust.b@test.local') as cb \gset
select tests.create_user('ops@test.local') as ops \gset
select tests.make_staff(:'ops', 'ADMIN');
select tests.create_user('onboarding@test.local', 'PROVIDER') as unapproved \gset
select tests.service_of(:'prov') as svc \gset
select tests.kathmandu() as ktm \gset

-- Validation
select tests.authenticate_as(:'ca');
select throws_ok(format($$select * from public.create_booking_request(%L, 'Fix the kitchen lights please', null, null, %s, null,
  'House 12, Baneshwor', null, '+9779800000001', now() - interval '1 day', now() - interval '23 hours')$$, :'svc', :'ktm'),
  'P0001', 'SC:SLOT_TOO_SOON', 'past slots are rejected');
select throws_ok(format($$select * from public.create_booking_request(%L, 'Fix the kitchen lights please', null, null, %s, null,
  'House 12, Baneshwor', null, '+9779800000001', %L, %L)$$, :'svc', :'ktm',
  tests.slot_start(3, 20), tests.slot_start(3, 21)),
  'P0001', 'SC:OUTSIDE_AVAILABILITY', 'slots outside the weekly schedule are rejected');
select throws_ok(format($$select * from public.create_booking_request(%L, 'Fix the kitchen lights please', null, null,
  (select id from public.local_levels where slug = 'pokhara'), null, 'Lakeside', null, '+9779800000001', %L, %L)$$, :'svc',
  tests.slot_start(3, 10), tests.slot_start(3, 12)),
  'P0001', 'SC:OUTSIDE_SERVICE_AREA', 'locations outside the service area are rejected');

-- Two customers request the same slot (allowed while PENDING, decision D-8).
select booking_id as b1, booking_reference as ref1 from public.create_booking_request(:'svc', 'Fix the kitchen lights please', null, null,
  :ktm, 4::smallint, 'House 12, Baneshwor', null, '+9779800000001', tests.slot_start(3, 10), tests.slot_start(3, 12)) \gset
select matches(:'ref1'::text, '^SC-[0-9]{6}-[0-9A-Z]{5}$', 'human-readable booking reference generated');
select is((select status::text from public.bookings where id = :'b1'), 'PENDING', 'booking starts as a PENDING request (rule 5)');
select throws_ok(format($$update public.bookings set status = 'COMPLETED' where id = %L$$, :'b1'), '42501', null,
  'S9: clients cannot update booking status directly');
select throws_ok(format($$select public.booking_transition(%L, 'ACCEPT')$$, :'b1'), 'P0001', 'SC:INVALID_TRANSITION',
  'customer cannot accept their own request');
select tests.clear_authentication();

select tests.authenticate_as(:'cb');
select booking_id as b2 from public.create_booking_request(:'svc', 'Ceiling fan installation needed', null, null,
  :ktm, null, 'Flat 3, Koteshwor', null, '+9779800000002', tests.slot_start(3, 11), tests.slot_start(3, 13)) \gset
select is((select count(*)::int from public.bookings where id = :'b1'), 0, 'S5: customer B cannot see customer A''s booking');
select throws_ok(format($$select public.booking_transition(%L, 'CANCEL', 'not mine')$$, :'b1'), 'P0001', 'SC:NOT_FOUND',
  'S5: customer B cannot act on customer A''s booking (and learns nothing)');
select tests.clear_authentication();

-- Provider view: no exact address/phone before acceptance.
select tests.authenticate_as(:'prov');
select is((select count(*)::int from public.bookings where provider_id = auth.uid()), 2, 'provider sees both requests');
select is((select count(*)::int from public.booking_private_details where booking_id = :'b1'), 0,
  'provider cannot see address/phone before accepting');
select throws_ok(format($$select public.booking_transition(%L, 'REJECT')$$, :'b2'), 'P0001', 'SC:REASON_REQUIRED',
  'rejection requires a reason');
select is(public.booking_transition(:'b1', 'ACCEPT')::text, 'ACCEPTED', 'provider accepts the first request');
select is((select count(*)::int from public.booking_private_details where booking_id = :'b1'), 1,
  'address/phone revealed after acceptance');
select throws_ok(format($$select public.booking_transition(%L, 'ACCEPT')$$, :'b2'), 'P0001', 'SC:SLOT_CONFLICT',
  'rule 7: overlapping booking cannot also be accepted (exclusion constraint)');
select is(public.booking_transition(:'b2', 'REJECT', 'Already booked at that time')::text, 'REJECTED', 'provider rejects with reason');
select throws_ok(format($$select public.booking_transition(%L, 'CONFIRM_COMPLETION')$$, :'b1'), 'P0001', 'SC:INVALID_TRANSITION',
  'provider cannot confirm completion');
select is(public.booking_transition(:'b1', 'START')::text, 'IN_PROGRESS', 'provider starts work');
select is(public.booking_transition(:'b1', 'MARK_COMPLETE')::text, 'COMPLETION_PENDING', 'provider marks complete → awaits customer');
select tests.clear_authentication();

-- Rule 8/9: completion requires the customer (or the disclosed admin fallback after the waiting period).
select tests.authenticate_as(:'ops', 'aal2');
select throws_ok(format($$select public.booking_transition(%L, 'ADMIN_COMPLETE', 'customer unresponsive')$$, :'b1'),
  'P0001', 'SC:FALLBACK_NOT_YET_ALLOWED', 'D-3: admin cannot complete before the fallback period');
select is((select count(*)::int from public.bookings where id = :'b1'), 1, 'staff with bookings.read can see the booking');
select tests.clear_authentication();

select tests.authenticate_as(:'ca');
select is(public.booking_transition(:'b1', 'CONFIRM_COMPLETION')::text, 'COMPLETED', 'customer confirms completion');
select tests.clear_authentication();

select is((select array_agg(to_status::text order by id) from public.booking_status_history where booking_id = :'b1'),
  '{PENDING,ACCEPTED,IN_PROGRESS,COMPLETION_PENDING,COMPLETED}', 'every transition recorded in history');
select is((select version from public.bookings where id = :'b1'), 5, 'version increments on each transition');
select ok((select count(*) from public.notifications where user_id = :'prov' and type = 'booking.request_received') = 2,
  'provider notified of each request');
select ok(exists (select 1 from public.notification_outbox where user_id = :'ca' and template = 'booking.accept'),
  'email queued in the outbox for the customer');
select throws_ok(format($$update public.booking_status_history set reason = 'x' where booking_id = %L$$, :'b1'),
  'P0001', null, 'S12: booking history is append-only, even for the owner role');

-- Reschedule flow
select tests.authenticate_as(:'cb');
select booking_id as b3 from public.create_booking_request(:'svc', 'Second visit for wiring check', null, null,
  :ktm, null, 'Flat 3, Koteshwor', null, '+9779800000002', tests.slot_start(4, 10), tests.slot_start(4, 11)) \gset
select tests.clear_authentication();
select tests.authenticate_as(:'prov');
select public.booking_transition(:'b3', 'ACCEPT');
select is(public.booking_transition(:'b3', 'REQUEST_RESCHEDULE', 'Delayed by another job',
  jsonb_build_object('slot_start', tests.slot_start(5, 14), 'slot_end', tests.slot_start(5, 15)))::text,
  'RESCHEDULE_REQUESTED', 'provider proposes a new time');
select throws_ok(format($$select public.booking_transition(%L, 'ACCEPT_RESCHEDULE')$$, :'b3'), 'P0001', 'SC:FORBIDDEN',
  'proposer cannot accept their own proposal');
select tests.clear_authentication();
select tests.authenticate_as(:'cb');
select is(public.booking_transition(:'b3', 'ACCEPT_RESCHEDULE')::text, 'ACCEPTED', 'customer accepts the new time');
select is((select lower(requested_slot) from public.bookings where id = :'b3'), tests.slot_start(5, 14), 'slot moved');
select tests.clear_authentication();

-- Unapproved providers are not bookable.
select ok(not exists (select 1 from public.provider_profiles where id = :'unapproved' and status = 'ACTIVE'),
  'onboarding provider is not ACTIVE');

select * from finish();
rollback;

-- Tests for the report and turning in: supabase/migrations/20261224000000_report_and_submission.sql.
--
-- Run with:  supabase test db

begin;

create extension if not exists pgtap with schema extensions;

select plan(49);

-- =====================================================================
-- Test data
-- =====================================================================
--   alice  created P1
--   bob    member of P1
--   carol  member of P1
--   dave   not in P1; alone in P2

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'alice@school.test', '{"full_name": "Alice"}'),
  ('22222222-2222-2222-2222-222222222222', 'bob@school.test',   '{"full_name": "Bob"}'),
  ('33333333-3333-3333-3333-333333333333', 'carol@school.test', '{"full_name": "Carol"}'),
  ('44444444-4444-4444-4444-444444444444', 'dave@school.test',  '{"full_name": "Dave"}');

insert into public.projects (id, created_by, name, invite_code) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Cell poster', 'AAAA-1111'),
  ('a2000000-0000-0000-0000-000000000002', '44444444-4444-4444-4444-444444444444', 'Dave solo', 'BBBB-2222');

insert into public.members (project_id, user_id, role, joined_at) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'creator', now()),
  ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'member',  now()),
  ('a1000000-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'member',  now()),
  ('a2000000-0000-0000-0000-000000000002', '44444444-4444-4444-4444-444444444444', 'creator', now());

insert into public.tasks (id, project_id, title, size, size_source, owner_id, status) values
  ('d1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'Draw', 'M', 'group_agreed',
   '33333333-3333-3333-3333-333333333333', 'doing');

insert into public.linked_items (id, project_id, provider, external_id, title, linked_by) values
  ('b1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'google', 'doc-1', 'Draft',
   '11111111-1111-1111-1111-111111111111');

-- =====================================================================
-- Saved copies know when the file was looked at before
-- =====================================================================

select public.claim_snapshot_items(10, 0);
select public.record_snapshot_check('b1000000-0000-0000-0000-000000000001', null,
  '2027-01-10T10:00:00Z', '2027-01-10T09:59:00Z', 'Draft', 'h1', '\x01');
-- Nothing had changed at 10:02, so there is no copy for that check.
select public.record_snapshot_check('b1000000-0000-0000-0000-000000000001', '2027-01-10T09:59:00Z',
  '2027-01-10T10:02:00Z', '2027-01-10T09:59:00Z', 'Draft', 'h1');
select public.record_snapshot_check('b1000000-0000-0000-0000-000000000001', '2027-01-10T09:59:00Z',
  '2027-01-10T10:04:00Z', '2027-01-10T10:03:00Z', 'Draft', 'h2', '\x02', '9',
  '[{"user_id": null, "email": "someone@else.test", "type": "edit", "occurred_at": "2027-01-10T10:03:00Z", "size": 5}]');

select results_eq(
  $$ select previous_check_at from public.snapshots order by taken_at $$,
  $$ values (null::timestamptz), ('2027-01-10T10:02:00Z'::timestamptz) $$,
  'a copy knows the check before it, even when that one saved nothing'
);

-- =====================================================================
-- Rating teammates
-- =====================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select lives_ok(
  $$ select public.save_my_ratings('a1000000-0000-0000-0000-000000000001',
       '{"22222222-2222-2222-2222-222222222222": 70, "33333333-3333-3333-3333-333333333333": 30}') $$,
  'alice can rate her teammates'
);
select lives_ok(
  $$ select public.save_my_ratings('a1000000-0000-0000-0000-000000000001',
       '{"22222222-2222-2222-2222-222222222222": 45, "33333333-3333-3333-3333-333333333333": 55}') $$,
  'and change her mind'
);
select results_eq(
  $$ select points from public.peer_ratings order by ratee_id $$, $$ values (45), (55) $$,
  'the new points replace the old ones'
);
select throws_ok(
  $$ select public.save_my_ratings('a1000000-0000-0000-0000-000000000001',
       '{"22222222-2222-2222-2222-222222222222": 45, "33333333-3333-3333-3333-333333333333": 54}') $$,
  '23514', null, 'the points must add up to 100'
);
select throws_ok(
  $$ select public.save_my_ratings('a1000000-0000-0000-0000-000000000001',
       '{"22222222-2222-2222-2222-222222222222": 120, "33333333-3333-3333-3333-333333333333": -20}') $$,
  '23514', null, 'nobody can get fewer than 0 or more than 100'
);
select throws_ok(
  $$ select public.save_my_ratings('a1000000-0000-0000-0000-000000000001', '{"22222222-2222-2222-2222-222222222222": 100}') $$,
  'GS409', null, 'every teammate must be in it'
);
select throws_ok(
  $$ select public.save_my_ratings('a1000000-0000-0000-0000-000000000001',
       '{"11111111-1111-1111-1111-111111111111": 50, "22222222-2222-2222-2222-222222222222": 25, "33333333-3333-3333-3333-333333333333": 25}') $$,
  'GS409', null, 'nobody rates themselves'
);
select throws_ok(
  $$ select public.save_my_ratings('a2000000-0000-0000-0000-000000000002', '{"44444444-4444-4444-4444-444444444444": 100}') $$,
  '42501', null, 'or a project they are not in'
);
select throws_ok(
  $$ insert into public.peer_ratings (project_id, rater_id, ratee_id, points)
     values ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
             '22222222-2222-2222-2222-222222222222', 100) $$,
  '42501', null, 'ratings only go through the function'
);
select throws_ok(
  $$ delete from public.peer_ratings $$, '42501', null, 'and cannot be deleted one by one'
);

set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';
select is_empty($$ select points from public.peer_ratings $$, 'bob cannot see what alice gave');

reset role;
delete from public.members where user_id = '33333333-3333-3333-3333-333333333333';
set local role authenticated;
select throws_ok(
  $$ select public.save_my_ratings('a1000000-0000-0000-0000-000000000001', '{"11111111-1111-1111-1111-111111111111": 100}') $$,
  '42501', null, 'two people cannot rate each other'
);
reset role;
insert into public.members (project_id, user_id, role, joined_at) values
  ('a1000000-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'member', now());
update public.tasks set owner_id = '33333333-3333-3333-3333-333333333333';

update public.projects set peer_rating_enabled = false where id = 'a1000000-0000-0000-0000-000000000001';
set local role authenticated;
select throws_ok(
  $$ select public.save_my_ratings('a1000000-0000-0000-0000-000000000001',
       '{"11111111-1111-1111-1111-111111111111": 50, "33333333-3333-3333-3333-333333333333": 50}') $$,
  '42501', null, 'nor when rating is switched off'
);
reset role;
update public.projects set peer_rating_enabled = true;

-- =====================================================================
-- Comments and confirmations
-- =====================================================================

set local role authenticated;
select lives_ok(
  $$ insert into public.report_comments (project_id, user_id, body)
     values ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'I made the photos.') $$,
  'bob can say why he disagrees'
);
select throws_ok(
  $$ insert into public.report_confirmations (project_id, user_id, shares)
     values ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', '{}') $$,
  '42501', null, 'only the server writes confirmations'
);

reset role;
insert into public.report_confirmations (project_id, user_id, shares) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '{}');
set local role authenticated;
select is((select count(*)::int from public.report_confirmations), 1, 'the group sees who confirmed');

set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select is_empty($$ delete from public.report_comments returning id $$, 'alice cannot remove what bob wrote');

set local request.jwt.claims = '{"sub": "44444444-4444-4444-4444-444444444444", "role": "authenticated"}';
select is_empty($$ select user_id from public.report_confirmations $$, 'an outsider sees no confirmations');
select is_empty($$ select body from public.report_comments $$, 'and no comments');
select throws_ok($$ select * from public.reports $$, '42501', null, 'nobody can read a report from the browser');

-- Bob leaves for a moment.
reset role;
delete from public.members where user_id = '22222222-2222-2222-2222-222222222222';
set local role authenticated;
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';
select results_eq(
  $$ select body from public.report_comments $$, $$ values ('I made the photos.') $$,
  'someone who left still finds their own comment, for their download'
);
select is_empty($$ select user_id from public.report_confirmations $$, 'but not what the others answered');
reset role;
insert into public.members (project_id, user_id, role, joined_at) values
  ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'member', now());

-- =====================================================================
-- The fingerprint changes when the report would
-- =====================================================================

reset role;
create temporary table seen (step int, print text);
insert into seen values (1, public.project_fingerprint('a1000000-0000-0000-0000-000000000001'));
insert into seen values (2, public.project_fingerprint('a1000000-0000-0000-0000-000000000001'));
select is((select count(distinct print)::int from seen), 1, 'nothing changed, so it is the same');

update public.tasks set size = 'L';
insert into seen values (3, public.project_fingerprint('a1000000-0000-0000-0000-000000000001'));
update public.peer_ratings set points = 100 - points;
insert into seen values (4, public.project_fingerprint('a1000000-0000-0000-0000-000000000001'));
update public.linked_items set title = 'Essay';
insert into seen values (5, public.project_fingerprint('a1000000-0000-0000-0000-000000000001'));
insert into public.checkins (project_id, user_id, did) values
  ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'The intro');
insert into seen values (6, public.project_fingerprint('a1000000-0000-0000-0000-000000000001'));
select is((select count(distinct print)::int from seen), 5, 'each change gives a new one');

insert into public.messages (project_id, sender_id, body) values
  ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'hi');
insert into seen values (7, public.project_fingerprint('a1000000-0000-0000-0000-000000000001'));
select is((select count(distinct print)::int from seen), 5, 'project chat is not scored, so it changes nothing');

-- =====================================================================
-- What the browser may change about a project
-- =====================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select throws_ok(
  $$ update public.projects set status = 'submitted' where id = 'a1000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'turning in is not a plain update'
);
select throws_ok(
  $$ select public.submit_project('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
       '{}', '[]', null, 'mine') $$,
  '42501', null, 'and not something the browser can ask the database for'
);

-- =====================================================================
-- Turning in
-- =====================================================================

reset role;
insert into public.reports (project_id, fingerprint, report) values ('a1000000-0000-0000-0000-000000000001', 'x', '{}');
select public.submit_project('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222',
  '{"shares": 1}', '[{"title": "Essay"}]', 'teacher@school.test', 'link-1');
select throws_ok(
  $$ select public.submit_project('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
       '{}', '[]', null, 'link-2') $$,
  'GS410', null, 'a project is turned in once'
);
select is(
  public.record_snapshot_check('b1000000-0000-0000-0000-000000000001', '2027-01-10T10:03:00Z', '2027-01-10T10:06:00Z',
    '2027-01-10T10:05:00Z', 'Essay', 'h3', '\x03'),
  false, 'a check that was still running saves nothing any more'
);
select is((select status::text from public.projects where name = 'Cell poster'), 'submitted', 'the project is closed');
select is((select count(*)::int from public.reports), 0, 'the working copy of the report is gone');
select is((select count(*)::int from public.snapshots where delete_after is null), 0, 'every saved copy has an end date');

set local role authenticated;
select is((select teacher_link_token from public.submissions), 'link-1', 'the group sees the link for the teacher');
select throws_ok($$ select report from public.submissions $$, '42501', null, 'but not the whole report');

-- Everything is closed now, also for someone who skips the site.
select throws_ok(
  $$ insert into public.tasks (project_id, title, size, size_source)
     values ('a1000000-0000-0000-0000-000000000001', 'Late', 'L', 'group_agreed') $$,
  '42501', null, 'no new tasks'
);
select is_empty($$ update public.tasks set status = 'done' returning id $$, 'no changes to tasks');
select throws_ok(
  $$ select public.agree_to_task('d1000000-0000-0000-0000-000000000001', 1) $$, 'P0002', null, 'no agreeing'
);
select is_empty($$ update public.projects set due_date = '2027-03-01' returning id $$, 'no new due date');
select throws_ok(
  $$ select public.save_my_ratings('a1000000-0000-0000-0000-000000000001',
       '{"22222222-2222-2222-2222-222222222222": 0, "33333333-3333-3333-3333-333333333333": 100}') $$,
  '42501', null, 'no new ratings'
);
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';
select is_empty($$ delete from public.report_comments returning id $$, 'comments stay as they are');

set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';
select isnt_empty(
  $$ delete from public.members where user_id = '33333333-3333-3333-3333-333333333333' returning id $$,
  'carol can still leave'
);
reset role;
select is((select owner_id from public.tasks), '33333333-3333-3333-3333-333333333333', 'which changes nothing about her tasks');

-- =====================================================================
-- Taking it back
-- =====================================================================

select public.take_back_project('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111');
select results_eq(
  $$ select p.status::text, s.teacher_link_token, s.taken_back_at is not null, s.report,
            (select count(*)::int from public.snapshots where delete_after is null)
     from public.submissions s join public.projects p on p.id = s.project_id $$,
  $$ values ('active', 'link-1', true, '{}'::jsonb, 2) $$,
  'the project is open again and its copies stay'
);
select is((select owner_id from public.tasks), null, 'and the task of carol, who left, is free for someone else');
select throws_ok(
  $$ select public.take_back_project('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111') $$,
  'GS410', null, 'once is enough'
);

select public.submit_project('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
  '{"shares": 2}', '[]', null, 'link-2');
select is(
  (select teacher_link_token from public.submissions where taken_back_at is null), 'link-1',
  'turned in again, the teacher keeps the same link'
);

-- 31 days later
update public.submissions set submitted_at = now() - interval '31 days';
update public.snapshots set delete_after = now() - interval '1 day';
select throws_ok(
  $$ select public.take_back_project('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111') $$,
  'GS410', null, 'after 30 days it is too late'
);
select public.delete_expired_copies();
select results_eq(
  $$ select (select count(*)::int from public.snapshots),
            (select count(*)::int from public.activity_events),
            (select count(external_editor_email)::int from public.activity_events) $$,
  $$ values (0, 1, 0) $$,
  'the copies are gone, and the email of the outside editor too'
);

select * from finish();
rollback;

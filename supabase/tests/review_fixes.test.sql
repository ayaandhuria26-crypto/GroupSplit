-- Tests for supabase/migrations/20261223000000_review_fixes.sql.
--
-- Run with:  supabase test db

begin;

create extension if not exists pgtap with schema extensions;

select plan(38);

-- alice created P1; bob and carol joined it by code. eve is not in it.
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'alice@school.test', '{"full_name": "Alice"}'),
  ('22222222-2222-2222-2222-222222222222', 'bob@school.test',   '{"full_name": "Bob"}'),
  ('33333333-3333-3333-3333-333333333333', 'carol@school.test', '{"full_name": "Carol"}'),
  ('44444444-4444-4444-4444-444444444444', 'eve@school.test',   '{"full_name": "Eve"}');

insert into public.projects (id, created_by, name, invite_code) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Cell poster', 'AAAA-1111');

insert into public.members (project_id, user_id, role, joined_at) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'creator', now()),
  ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'member',  now()),
  ('a1000000-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'member',  now());

insert into public.tasks (id, project_id, title, size, size_source, owner_id, status) values
  ('d1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'Intro',  'S', 'group_agreed', '33333333-3333-3333-3333-333333333333', 'todo'),
  ('d2000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000001', 'Poster', 'M', 'group_agreed', '33333333-3333-3333-3333-333333333333', 'done'),
  ('d3000000-0000-0000-0000-000000000003', 'a1000000-0000-0000-0000-000000000001', 'Essay',  'S', 'rubric',       '22222222-2222-2222-2222-222222222222', 'todo'),
  ('d4000000-0000-0000-0000-000000000004', 'a1000000-0000-0000-0000-000000000001', 'Slides', 'S', 'ai',           '22222222-2222-2222-2222-222222222222', 'todo');

insert into public.linked_items (id, project_id, provider, external_id, title, linked_by) values
  ('b1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'google', 'doc-1', 'Draft',
   '33333333-3333-3333-3333-333333333333');

-- =====================================================================
-- Agreeing to what was on the screen
-- =====================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
update public.tasks set size = 'L' where id = 'd1000000-0000-0000-0000-000000000001';

set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';
select throws_ok(
  $$ select public.agree_to_task('d1000000-0000-0000-0000-000000000001', 1) $$, 'GS409', null,
  'agreeing to an older version of a task is refused'
);
select lives_ok(
  $$ select public.agree_to_task('d1000000-0000-0000-0000-000000000001', 2) $$,
  'agreeing to the current version works'
);
select throws_ok(
  $$ update public.tasks set agreement_version = 9 where id = 'd1000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'students cannot set the version themselves'
);

-- =====================================================================
-- Sizes and finished tasks
-- =====================================================================

select throws_ok(
  $$ update public.tasks set size = 'L' where id = 'd3000000-0000-0000-0000-000000000003' $$, 'GS405', null,
  'a student cannot change a size from the rubric'
);
select throws_ok(
  $$ update public.tasks set size = 'L', size_source = 'group_agreed' where id = 'd3000000-0000-0000-0000-000000000003' $$,
  'GS405', null, 'or relabel it to get around that'
);
select lives_ok(
  $$ update public.tasks set status = 'doing' where id = 'd3000000-0000-0000-0000-000000000003' $$,
  'other changes to that task still work'
);
update public.tasks set size = 'L' where id = 'd4000000-0000-0000-0000-000000000004';
select is(
  (select size_source::text from public.tasks where id = 'd4000000-0000-0000-0000-000000000004'), 'group_agreed',
  'changing a suggested size makes it the group''s size'
);

select throws_ok(
  $$ update public.tasks set status = 'doing' where id = 'd2000000-0000-0000-0000-000000000002' $$, 'GS423', null,
  'bob cannot reopen carol''s finished task'
);
select throws_ok(
  $$ update public.tasks set owner_id = '22222222-2222-2222-2222-222222222222' where id = 'd2000000-0000-0000-0000-000000000002' $$,
  'GS423', null, 'bob cannot take over carol''s finished task'
);
select throws_ok(
  $$ delete from public.tasks where id = 'd2000000-0000-0000-0000-000000000002' $$, 'GS423', null,
  'bob cannot delete carol''s finished task'
);
select lives_ok(
  $$ select public.agree_to_task('d2000000-0000-0000-0000-000000000002', 1) $$,
  'bob can still agree to a finished task'
);

set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';
select lives_ok(
  $$ update public.tasks set status = 'doing' where id = 'd2000000-0000-0000-0000-000000000002' $$,
  'carol can reopen her own task'
);
update public.tasks set status = 'done' where id = 'd2000000-0000-0000-0000-000000000002';
select is(
  (select count(*)::int from public.audit_log where action = 'task_reopened'
     and actor_id = '33333333-3333-3333-3333-333333333333' and details ? 'was_completed_at'),
  1, 'reopening is written to the audit log with the old finish time'
);

-- =====================================================================
-- Emails and made-up times
-- =====================================================================

select throws_ok($$ select school_email from public.profiles $$, '42501', null, 'students cannot read emails');
select is((select count(name)::int from public.profiles), 3, 'they still see teammates'' names');
select throws_ok($$ select invited_email from public.members $$, '42501', null, 'or the email on an invite');
select throws_ok(
  $$ insert into public.checkins (project_id, user_id, did, created_at)
     values ('a1000000-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'Lots', '2026-01-01') $$,
  '42501', null, 'a check-in cannot be backdated'
);
select lives_ok(
  $$ insert into public.checkins (project_id, user_id, did)
     values ('a1000000-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'The intro') $$,
  'a normal check-in works'
);
select lives_ok(
  $$ insert into public.messages (project_id, sender_id, body)
     values ('a1000000-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'Hi') $$,
  'a normal message works'
);

set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select lives_ok(
  $$ insert into public.members (project_id, invited_email) values ('a1000000-0000-0000-0000-000000000001', 'dave@school.test') $$,
  'the creator can invite by email'
);
select throws_ok(
  $$ insert into public.members (project_id, invited_email) values ('a1000000-0000-0000-0000-000000000001', 'Dave@school.test') $$,
  '23505', null, 'the same email in other capitals is a duplicate'
);
select throws_ok(
  $$ insert into public.members (project_id, invited_email, role) values ('a1000000-0000-0000-0000-000000000001', 'x@school.test', 'creator') $$,
  '42501', null, 'an invite cannot come with the creator role'
);
reset role;
select throws_ok(
  $$ update public.projects set scoring_weights = '{"content": -5}' where id = 'a1000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'weights must cover all five signals and total 100'
);
select lives_ok(
  $$ update public.projects set scoring_weights = '{"content": 50, "tasks": 25, "peer": 15, "activity": 5, "communication": 5}'
     where id = 'a1000000-0000-0000-0000-000000000001' $$,
  'another preset is accepted'
);
set local role authenticated;

-- =====================================================================
-- Feedback
-- =====================================================================

select lives_ok($$ insert into public.feedback (page, body) values ('/projects', 'Nice') $$, 'feedback can be sent');
select throws_ok($$ select * from public.feedback $$, '42501', null, 'feedback cannot be read back');
reset role;
select is(
  (select user_id from public.feedback), '11111111-1111-1111-1111-111111111111', 'feedback is stored with its sender'
);

-- =====================================================================
-- Snapshots
-- =====================================================================

set local request.jwt.claims = '{}';
select is(
  (select linked_by from public.claim_snapshot_items(10, 0)), '33333333-3333-3333-3333-333333333333',
  'a member''s Google access is used'
);
select is(
  public.record_snapshot_check('b1000000-0000-0000-0000-000000000001', null, now(), '2027-01-10T09:59:00Z', 'Draft', 'h1', '\x1f8b', '7',
    '[{"user_id": "33333333-3333-3333-3333-333333333333", "email": null, "type": "edit", "occurred_at": "2027-01-10T09:59:00Z", "size": 12}]'),
  true, 'the first check is saved'
);
select is(
  public.record_snapshot_check('b1000000-0000-0000-0000-000000000001', null, now(), '2027-01-10T09:59:00Z', 'Draft', 'h1', '\x1f8b'),
  false, 'a second check that started from the same point is not'
);
select is((select count(*)::int from public.snapshots), 1, 'so there is one copy');
select is(
  (select user_id from public.activity_events where snapshot_id = (select id from public.snapshots)),
  '33333333-3333-3333-3333-333333333333', 'and the copy knows who edited it'
);

-- =====================================================================
-- Leaving and deleting
-- =====================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';
delete from public.members where user_id = '33333333-3333-3333-3333-333333333333';

reset role;
select is(
  (select array_agg(owner_id order by title) from public.tasks where title in ('Intro', 'Poster')),
  array[null, '33333333-3333-3333-3333-333333333333']::uuid[],
  'leaving frees unfinished tasks and keeps finished ones'
);
select is(
  (select linked_by from public.claim_snapshot_items(10, 0)), null,
  'the Google access of someone who left is not used'
);

set local request.jwt.claims = '{}';
select lives_ok(
  $$ delete from auth.users where id = '22222222-2222-2222-2222-222222222222' $$,
  'an account that joined by code can be deleted'
);
select is(
  (select count(*)::int from public.members where user_id is null and invited_email is null and joined_at is not null),
  1, 'it leaves an anonymous former member'
);

insert into public.members (project_id, user_id, joined_at) values
  ('a1000000-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', now());
insert into public.tasks (project_id, title, size, size_source, owner_id, status) values
  ('a1000000-0000-0000-0000-000000000001', 'Eve task', 'S', 'group_agreed', '44444444-4444-4444-4444-444444444444', 'done');

set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select lives_ok(
  $$ delete from public.projects where id = 'a1000000-0000-0000-0000-000000000001' $$,
  'the creator can delete a project that has other members'
);
reset role;
select is((select count(*)::int from public.tasks), 0, 'and its tasks go with it');

select * from finish();

rollback;

-- Privacy tests for the row-level security rules in the initial schema.
--
-- Run with:  supabase test db
--
-- Each block signs in as one person (by switching to the "authenticated" role
-- and setting the JWT claims Supabase would set), then checks what that person
-- can and cannot see or change. Everything runs inside one transaction that is
-- rolled back at the end, so the database is left untouched.

begin;

create extension if not exists pgtap with schema extensions;

select plan(62);

-- =====================================================================
-- Test data (inserted as the database owner, so RLS does not apply)
-- =====================================================================
--   alice  student, created project P1 (in Tess's class)
--   bob    student, member of P1
--   carol  student, created P2 and the archived P3, not in P1
--   dave   student, invited to P1 by email, has not joined yet
--   tess   teacher of the class P1 belongs to
--   tom    teacher of an unrelated class

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'alice@school.test', '{"full_name": "Alice"}'),
  ('22222222-2222-2222-2222-222222222222', 'bob@school.test',   '{"full_name": "Bob"}'),
  ('33333333-3333-3333-3333-333333333333', 'carol@school.test', '{"full_name": "Carol"}'),
  ('44444444-4444-4444-4444-444444444444', 'dave@school.test',  '{"name": "Dave"}'),
  ('55555555-5555-5555-5555-555555555555', 'tess@school.test',  '{"full_name": "Tess"}'),
  ('66666666-6666-6666-6666-666666666666', 'tom@school.test',   '{}');

update public.profiles set role = 'teacher'
where id in ('55555555-5555-5555-5555-555555555555', '66666666-6666-6666-6666-666666666666');

insert into public.classes (id, teacher_id, name) values
  ('c1000000-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'Biology 9'),
  ('c2000000-0000-0000-0000-000000000002', '66666666-6666-6666-6666-666666666666', 'History 10');

insert into public.projects (id, class_id, created_by, name, invite_code, status) values
  ('a1000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-000000000001',
   '11111111-1111-1111-1111-111111111111', 'Cell poster', 'AAAA-1111', 'active'),
  ('a2000000-0000-0000-0000-000000000002', null,
   '33333333-3333-3333-3333-333333333333', 'Carol solo', 'BBBB-2222', 'active'),
  ('a3000000-0000-0000-0000-000000000003', null,
   '33333333-3333-3333-3333-333333333333', 'Old project', 'CCCC-3333', 'archived');

insert into public.members (project_id, user_id, invited_email, role, joined_at) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', null, 'creator', now()),
  ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', null, 'member',  now()),
  ('a1000000-0000-0000-0000-000000000001', null, 'Dave@School.test', 'member', null),
  ('a2000000-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', null, 'creator', now()),
  ('a3000000-0000-0000-0000-000000000003', '33333333-3333-3333-3333-333333333333', null, 'creator', now());

insert into public.tasks (project_id, title, size, size_source, owner_id) values
  ('a1000000-0000-0000-0000-000000000001', 'Draw the cell', 'M', 'group_agreed', '11111111-1111-1111-1111-111111111111'),
  ('a1000000-0000-0000-0000-000000000001', 'Write labels',  'S', 'group_agreed', '22222222-2222-2222-2222-222222222222'),
  ('a2000000-0000-0000-0000-000000000002', 'Carol task',    'L', 'rubric',       '33333333-3333-3333-3333-333333333333');

insert into public.messages (project_id, sender_id, body) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Hi team'),
  ('a2000000-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'Note to self');

insert into public.linked_items (id, project_id, provider, external_id, title, linked_by) values
  ('b1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001',
   'google', 'doc-p1', 'Poster text', '11111111-1111-1111-1111-111111111111'),
  ('b2000000-0000-0000-0000-000000000002', 'a2000000-0000-0000-0000-000000000002',
   'google', 'doc-p2', 'Carol notes', '33333333-3333-3333-3333-333333333333');

insert into public.snapshots (project_id, linked_item_id, content_gz, content_sha256) values
  ('a1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001', '\x00'::bytea, 'abc');

insert into public.connector_accounts (user_id, provider, encrypted_tokens) values
  ('11111111-1111-1111-1111-111111111111', 'google', 'ciphertext');

insert into public.activity_events (project_id, linked_item_id, user_id, type, occurred_at, size_of_change) values
  ('a1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001',
   '11111111-1111-1111-1111-111111111111', 'edit', now(), 120),
  ('a1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001',
   '22222222-2222-2222-2222-222222222222', 'edit', now(), 40);

insert into public.flags (project_id, user_id, type) values
  ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'big_paste');

insert into public.peer_ratings (project_id, rater_id, ratee_id, points) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 100),
  ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 100);

-- =====================================================================
-- Schema-level guarantees
-- =====================================================================

select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity),
  0,
  'every table in public has row-level security turned on'
);

select is(
  (select count(*)::int from pg_policies
   where schemaname = 'public' and tablename in ('connector_accounts', 'snapshots')),
  0,
  'connector_accounts and snapshots have no policies (server-only)'
);

select is(
  (select name from public.profiles where id = '44444444-4444-4444-4444-444444444444'),
  'Dave',
  'sign-up trigger creates a profile using the Google name'
);

-- =====================================================================
-- Signed out (anon)
-- =====================================================================

set local role anon;
set local request.jwt.claims = '{"role": "anon"}';

select is((select count(*)::int from public.projects), 0, 'anon sees no projects');
select throws_ok($$ select count(*) from public.profiles $$, '42501', null, 'anon cannot read profiles');
select throws_ok($$ select count(*) from public.members $$, '42501', null, 'anon cannot read members');
select is((select count(*)::int from public.messages), 0, 'anon sees no messages');

select throws_ok(
  $$ select public.create_project('Sneaky') $$,
  '42501', null,
  'anon cannot call create_project'
);

select throws_ok(
  $$ select public.join_project('AAAA-1111') $$,
  '42501', null,
  'anon cannot call join_project'
);

reset role;

-- =====================================================================
-- Alice: creator of P1
-- =====================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select results_eq(
  $$ select id from public.projects order by id $$,
  $$ values ('a1000000-0000-0000-0000-000000000001'::uuid) $$,
  'alice sees only her own project'
);

select is((select count(*)::int from public.tasks), 2, 'alice sees the two P1 tasks and not Carol''s');
select is((select count(*)::int from public.messages), 1, 'alice sees only P1 messages');
select is((select count(*)::int from public.linked_items), 1, 'alice sees only P1 linked files');

select set_eq(
  $$ select name from public.profiles $$,
  array['Alice', 'Bob'],
  'alice sees her own profile and her teammate, nobody else'
);

select is((select count(*)::int from public.connector_accounts), 0, 'alice cannot read Google tokens, not even her own');
select is((select count(*)::int from public.snapshots), 0, 'alice cannot read raw snapshots');

select throws_ok(
  $$ insert into public.connector_accounts (user_id, provider, encrypted_tokens)
     values ('11111111-1111-1111-1111-111111111111', 'github', 'x') $$,
  '42501', null,
  'alice cannot write Google tokens'
);

select throws_ok(
  $$ insert into public.snapshots (project_id, linked_item_id, content_gz, content_sha256)
     values ('a1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001', '\x00', 'x') $$,
  '42501', null,
  'alice cannot write snapshots'
);

select results_eq(
  $$ select rater_id, ratee_id from public.peer_ratings $$,
  $$ values ('11111111-1111-1111-1111-111111111111'::uuid, '22222222-2222-2222-2222-222222222222'::uuid) $$,
  'alice sees only the peer rating she gave'
);

select results_eq(
  $$ select user_id from public.activity_events $$,
  $$ values ('11111111-1111-1111-1111-111111111111'::uuid) $$,
  'alice sees only her own activity timeline'
);

select is((select count(*)::int from public.flags), 0, 'alice cannot see the flag raised on Bob');

select lives_ok(
  $$ update public.profiles set name = 'Alice B.' where id = '11111111-1111-1111-1111-111111111111' $$,
  'alice can rename herself'
);

select throws_ok(
  $$ update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null,
  'alice cannot make herself a teacher'
);

select throws_ok(
  $$ update public.profiles set school_email = 'x@evil.test' where id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null,
  'alice cannot change her school email'
);

update public.profiles set name = 'Hacked' where id = '22222222-2222-2222-2222-222222222222';

select throws_ok(
  $$ insert into public.peer_ratings (project_id, rater_id, ratee_id, points)
     values ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
             '33333333-3333-3333-3333-333333333333', 50) $$,
  '42501', null,
  'alice cannot rate someone outside her project'
);

select throws_ok(
  $$ insert into public.peer_ratings (project_id, rater_id, ratee_id, points)
     values ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222',
             '11111111-1111-1111-1111-111111111111', 10) $$,
  '42501', null,
  'alice cannot submit a rating in Bob''s name'
);

select throws_ok(
  $$ insert into public.tasks (project_id, title, size, size_source)
     values ('a2000000-0000-0000-0000-000000000002', 'Intruder', 'S', 'rubric') $$,
  '42501', null,
  'alice cannot add tasks to a project she is not in'
);

select throws_ok(
  $$ insert into public.messages (project_id, sender_id, body)
     values ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Fake') $$,
  '42501', null,
  'alice cannot send a message as Bob'
);

reset role;

select is(
  (select name from public.profiles where id = '22222222-2222-2222-2222-222222222222'),
  'Bob',
  'alice''s attempt to rename Bob changed nothing'
);

-- =====================================================================
-- Bob: member of P1
-- =====================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select is(
  (select count(*)::int from public.peer_ratings where rater_id = '11111111-1111-1111-1111-111111111111'),
  0,
  'bob cannot see the rating Alice gave him'
);

select is((select count(*)::int from public.flags), 1, 'bob can see the flag raised on himself');

update public.peer_ratings set points = 0
where rater_id = '11111111-1111-1111-1111-111111111111';

update public.projects set name = 'Renamed by Bob'
where id = 'a1000000-0000-0000-0000-000000000001';

select throws_ok(
  $$ insert into public.members (project_id, invited_email)
     values ('a1000000-0000-0000-0000-000000000001', 'friend@school.test') $$,
  '42501', null,
  'a member who is not the creator cannot invite people'
);

reset role;

select is(
  (select points from public.peer_ratings
   where rater_id = '11111111-1111-1111-1111-111111111111' and ratee_id = '22222222-2222-2222-2222-222222222222'),
  100,
  'bob could not change the rating Alice gave him'
);

select is(
  (select name from public.projects where id = 'a1000000-0000-0000-0000-000000000001'),
  'Cell poster',
  'bob (not the creator) could not rename the project'
);

-- =====================================================================
-- Carol: outsider to P1
-- =====================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';

select set_eq(
  $$ select id from public.projects $$,
  $$ values ('a2000000-0000-0000-0000-000000000002'::uuid), ('a3000000-0000-0000-0000-000000000003'::uuid) $$,
  'carol sees only her own projects'
);

select is(
  (select count(*)::int from public.members where project_id = 'a1000000-0000-0000-0000-000000000001'),
  0,
  'carol cannot see who is in P1'
);

select is(
  (select count(*)::int from public.tasks where project_id = 'a1000000-0000-0000-0000-000000000001'),
  0,
  'carol cannot see P1 tasks'
);

select is(
  (select count(*)::int from public.profiles where id <> '33333333-3333-3333-3333-333333333333'),
  0,
  'carol cannot see anyone else''s profile'
);

delete from public.projects where id = 'a1000000-0000-0000-0000-000000000001';

reset role;

select is(
  (select count(*)::int from public.projects where id = 'a1000000-0000-0000-0000-000000000001'),
  1,
  'carol could not delete P1'
);

-- =====================================================================
-- Teachers
-- =====================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub": "55555555-5555-5555-5555-555555555555", "role": "authenticated"}';

select results_eq(
  $$ select id from public.projects $$,
  $$ values ('a1000000-0000-0000-0000-000000000001'::uuid) $$,
  'tess sees the project in her class and nothing else'
);

select is((select count(*)::int from public.activity_events), 2, 'tess sees every activity timeline in her class project');
select is((select count(*)::int from public.flags), 1, 'tess sees flags in her class project');
select is((select count(*)::int from public.peer_ratings), 0, 'tess cannot see individual peer ratings');

select set_eq(
  $$ select name from public.profiles $$,
  array['Alice B.', 'Bob', 'Tess'],
  'tess sees her students'' profiles'
);

select is((select count(*)::int from public.snapshots), 0, 'tess cannot read raw snapshots either');

set local request.jwt.claims = '{"sub": "66666666-6666-6666-6666-666666666666", "role": "authenticated"}';

select is((select count(*)::int from public.projects), 0, 'tom (another teacher) sees no projects');
select is((select count(*)::int from public.activity_events), 0, 'tom sees no activity');

reset role;

-- =====================================================================
-- Server (service role) still has full access
-- =====================================================================

set local role service_role;

select is((select count(*)::int from public.snapshots), 1, 'the server can read snapshots');
select is((select count(*)::int from public.connector_accounts), 1, 'the server can read Google tokens');

reset role;

-- =====================================================================
-- create_project and join_project
-- =====================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';

select lives_ok(
  $$ select public.create_project('Carol group 2', 'Chem', '2027-03-01') $$,
  'carol can create a project'
);

select is(
  (select count(*)::int from public.members
   where user_id = '33333333-3333-3333-3333-333333333333' and role = 'creator' and joined_at is not null),
  3,
  'create_project makes the caller the creator of the new project'
);

select is(
  public.join_project(' aaaa-1111 '),
  'a1000000-0000-0000-0000-000000000001'::uuid,
  'carol can join P1 with its invite code (case and spaces ignored)'
);

select is(
  public.join_project('AAAA-1111'),
  'a1000000-0000-0000-0000-000000000001'::uuid,
  'joining twice returns the same project'
);

select is(
  (select count(*)::int from public.members
   where project_id = 'a1000000-0000-0000-0000-000000000001'
     and user_id = '33333333-3333-3333-3333-333333333333'),
  1,
  'joining twice does not add a second member row'
);

select is(
  (select count(*)::int from public.tasks where project_id = 'a1000000-0000-0000-0000-000000000001'),
  2,
  'after joining, carol can see P1 tasks'
);

select throws_ok(
  $$ select public.join_project('ZZZZ-9999') $$,
  'P0002', null,
  'an unknown invite code is rejected'
);

select throws_ok(
  $$ select public.join_project('CCCC-3333') $$,
  'P0002', null,
  'an archived project cannot be joined'
);

set local request.jwt.claims = '{"sub": "44444444-4444-4444-4444-444444444444", "role": "authenticated"}';

select is(
  public.join_project('AAAA-1111'),
  'a1000000-0000-0000-0000-000000000001'::uuid,
  'dave can join the project he was invited to'
);

reset role;

select results_eq(
  $$ select user_id, joined_at is not null
     from public.members
     where project_id = 'a1000000-0000-0000-0000-000000000001' and invited_email = 'Dave@School.test' $$,
  $$ values ('44444444-4444-4444-4444-444444444444'::uuid, true) $$,
  'dave''s email invite row was claimed instead of adding a duplicate'
);

-- =====================================================================
-- Rules that keep the record trustworthy
-- =====================================================================
-- These run last because a failure leaves the changed row behind.

update public.projects set settings_locked_at = now()
where id = 'a1000000-0000-0000-0000-000000000001';

set local role authenticated;
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select throws_ok(
  $$ update public.peer_ratings
     set ratee_id = '44444444-4444-4444-4444-444444444444', project_id = 'a2000000-0000-0000-0000-000000000002'
     where rater_id = '22222222-2222-2222-2222-222222222222' $$,
  '42501', null,
  'a rater cannot move their rating to another project or a non-member'
);

set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select throws_ok(
  $$ update public.projects
     set scoring_weights = '{"content": 100, "tasks": 0, "peer": 0, "activity": 0, "communication": 0}'
     where id = 'a1000000-0000-0000-0000-000000000001' $$,
  '42501', null,
  'scoring weights cannot be changed by students after settings lock'
);

select throws_ok(
  $$ update public.projects
     set class_id = 'c2000000-0000-0000-0000-000000000002'
     where id = 'a1000000-0000-0000-0000-000000000001' $$,
  '42501', null,
  'a student cannot move a project into another teacher''s class'
);

reset role;

select * from finish();

rollback;

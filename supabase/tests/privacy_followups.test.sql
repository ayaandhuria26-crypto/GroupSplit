-- Tests for supabase/migrations/20261222000000_privacy_followups.sql.
--
-- Run with:  supabase test db

begin;

create extension if not exists pgtap with schema extensions;

select plan(10);

-- =====================================================================
-- Test data
-- =====================================================================
--   alice  student, created P1
--   bob    student, member of P1 (gets removed by alice)
--   carol  student, member of P1 (leaves on her own)
--   tess   teacher of the class P1 belongs to

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'alice@school.test', '{"full_name": "Alice"}'),
  ('22222222-2222-2222-2222-222222222222', 'bob@school.test',   '{"full_name": "Bob"}'),
  ('33333333-3333-3333-3333-333333333333', 'carol@school.test', '{"full_name": "Carol"}'),
  ('55555555-5555-5555-5555-555555555555', 'tess@school.test',  '{"full_name": "Tess"}');

update public.profiles set role = 'teacher' where id = '55555555-5555-5555-5555-555555555555';

insert into public.classes (id, teacher_id, name) values
  ('c1000000-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'Biology 9');

insert into public.projects (id, class_id, created_by, name, invite_code) values
  ('a1000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-000000000001',
   '11111111-1111-1111-1111-111111111111', 'Cell poster', 'AAAA-1111');

insert into public.members (project_id, user_id, role, joined_at) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'creator', now()),
  ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'member',  now()),
  ('a1000000-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'member',  now());

insert into public.excused_days (id, project_id, user_id, day, reason) values
  ('e1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001',
   '22222222-2222-2222-2222-222222222222', '2027-01-10', 'Sick');

-- =====================================================================
-- Removed members can't rejoin; members who left can
-- =====================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

delete from public.members
where project_id = 'a1000000-0000-0000-0000-000000000001'
  and user_id = '22222222-2222-2222-2222-222222222222';

select is(
  (select count(*)::int from public.project_removals where user_id = '22222222-2222-2222-2222-222222222222'),
  1,
  'removing bob records the removal, visible to the creator'
);

set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select throws_ok(
  $$ select public.join_project('aaaa-1111') $$,
  'GS403', null,
  'a removed member cannot rejoin with the invite code'
);

select is(
  (select count(*)::int from public.project_removals),
  0,
  'the removed member cannot see the removal list'
);

set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';

delete from public.members
where project_id = 'a1000000-0000-0000-0000-000000000001'
  and user_id = '33333333-3333-3333-3333-333333333333';

select lives_ok(
  $$ select public.join_project('AAAA-1111') $$,
  'a member who left on their own can rejoin'
);

set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

delete from public.project_removals where user_id = '22222222-2222-2222-2222-222222222222';

set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select lives_ok(
  $$ select public.join_project('AAAA-1111') $$,
  'once the creator lifts the removal, the member can rejoin'
);

-- =====================================================================
-- Teachers can only confirm excused days
-- =====================================================================

set local request.jwt.claims = '{"sub": "55555555-5555-5555-5555-555555555555", "role": "authenticated"}';

select lives_ok(
  $$ update public.excused_days set confirmed_by = '55555555-5555-5555-5555-555555555555'
     where id = 'e1000000-0000-0000-0000-000000000001' $$,
  'the teacher can confirm an excused day'
);

select throws_ok(
  $$ update public.excused_days set day = '2027-03-01'
     where id = 'e1000000-0000-0000-0000-000000000001' $$,
  '42501', null,
  'the teacher cannot change the date of an excused day'
);

select throws_ok(
  $$ update public.excused_days set confirmed_by = '11111111-1111-1111-1111-111111111111'
     where id = 'e1000000-0000-0000-0000-000000000001' $$,
  '42501', null,
  'the teacher cannot confirm in someone else''s name'
);

-- =====================================================================
-- A creator who left loses creator powers
-- =====================================================================

set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

delete from public.members
where project_id = 'a1000000-0000-0000-0000-000000000001'
  and user_id = '11111111-1111-1111-1111-111111111111';

update public.projects set name = 'Renamed after leaving'
where id = 'a1000000-0000-0000-0000-000000000001';

delete from public.projects where id = 'a1000000-0000-0000-0000-000000000001';

reset role;

select is(
  (select name from public.projects where id = 'a1000000-0000-0000-0000-000000000001'),
  'Cell poster',
  'a creator who left cannot rename the project'
);

select is(
  (select count(*)::int from public.projects where id = 'a1000000-0000-0000-0000-000000000001'),
  1,
  'a creator who left cannot delete the project'
);

select * from finish();

rollback;

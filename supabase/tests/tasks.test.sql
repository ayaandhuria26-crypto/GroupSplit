-- Tests for supabase/migrations/20261222010000_task_agreement.sql.
--
-- Run with:  supabase test db

begin;

create extension if not exists pgtap with schema extensions;

select plan(22);

-- =====================================================================
-- Test data
-- =====================================================================
--   alice  student, created P1
--   bob    student, member of P1
--   carol  student, created P2, not in P1
--   dave   invited to P1 by email, not joined
--   tess   teacher of the class P1 belongs to

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'alice@school.test', '{"full_name": "Alice"}'),
  ('22222222-2222-2222-2222-222222222222', 'bob@school.test',   '{"full_name": "Bob"}'),
  ('33333333-3333-3333-3333-333333333333', 'carol@school.test', '{"full_name": "Carol"}'),
  ('44444444-4444-4444-4444-444444444444', 'dave@school.test',  '{"full_name": "Dave"}'),
  ('55555555-5555-5555-5555-555555555555', 'tess@school.test',  '{"full_name": "Tess"}');

update public.profiles set role = 'teacher' where id = '55555555-5555-5555-5555-555555555555';

insert into public.classes (id, teacher_id, name) values
  ('c1000000-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'Biology 9');

insert into public.projects (id, class_id, created_by, name, invite_code) values
  ('a1000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-000000000001',
   '11111111-1111-1111-1111-111111111111', 'Cell poster', 'AAAA-1111'),
  ('a2000000-0000-0000-0000-000000000002', null,
   '33333333-3333-3333-3333-333333333333', 'Carol solo', 'BBBB-2222');

insert into public.members (project_id, user_id, invited_email, role, joined_at) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', null, 'creator', now()),
  ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', null, 'member',  now()),
  ('a1000000-0000-0000-0000-000000000001', null, 'dave@school.test', 'member', null),
  ('a2000000-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', null, 'creator', now());

insert into public.tasks (id, project_id, title, size, size_source, owner_id) values
  ('d2000000-0000-0000-0000-000000000002', 'a2000000-0000-0000-0000-000000000002',
   'Carol task', 'L', 'group_agreed', '33333333-3333-3333-3333-333333333333');

-- =====================================================================
-- Creating tasks
-- =====================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

insert into public.tasks (project_id, title, size, size_source, owner_id) values
  ('a1000000-0000-0000-0000-000000000001', 'Draw the cell', 'M', 'group_agreed', '22222222-2222-2222-2222-222222222222');

-- Give the new task a fixed id so the checks below can refer to it.
reset role;
update public.tasks set id = 'd1000000-0000-0000-0000-000000000001' where title = 'Draw the cell';
set local role authenticated;

select is(
  (select agreed_by from public.tasks where id = 'd1000000-0000-0000-0000-000000000001'),
  array['11111111-1111-1111-1111-111111111111']::uuid[],
  'the person who proposes a task counts as agreeing to it'
);

select throws_ok(
  $$ insert into public.tasks (project_id, title, size, size_source, agreed_by)
     values ('a1000000-0000-0000-0000-000000000001', 'Sneaky', 'S', 'group_agreed',
             array['22222222-2222-2222-2222-222222222222']::uuid[]) $$,
  '42501', null,
  'a student cannot set agreed_by when creating a task'
);

select throws_ok(
  $$ insert into public.tasks (project_id, title, size, size_source)
     values ('a1000000-0000-0000-0000-000000000001', 'Self-sized', 'L', 'rubric') $$,
  '42501', null,
  'a student cannot claim a rubric size'
);

select throws_ok(
  $$ insert into public.tasks (project_id, title, size, size_source, owner_id)
     values ('a1000000-0000-0000-0000-000000000001', 'Outsider task', 'S', 'group_agreed',
             '33333333-3333-3333-3333-333333333333') $$,
  '23514', null,
  'a task cannot be given to someone outside the project'
);

select throws_ok(
  $$ insert into public.tasks (project_id, title, size, size_source)
     values ('a2000000-0000-0000-0000-000000000002', 'Intruder', 'S', 'group_agreed') $$,
  '42501', null,
  'a student cannot add tasks to a project they are not in'
);

-- =====================================================================
-- Agreeing
-- =====================================================================

select throws_ok(
  $$ update public.tasks set agreed_by = array['22222222-2222-2222-2222-222222222222']::uuid[]
     where id = 'd1000000-0000-0000-0000-000000000001' $$,
  '42501', null,
  'a student cannot write agreed_by directly'
);

set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select is(
  public.agree_to_task('d1000000-0000-0000-0000-000000000001', (select agreement_version from public.tasks where id = 'd1000000-0000-0000-0000-000000000001')),
  array['11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222']::uuid[],
  'bob agrees and is added to the list'
);

select is(
  public.agree_to_task('d1000000-0000-0000-0000-000000000001', (select agreement_version from public.tasks where id = 'd1000000-0000-0000-0000-000000000001')),
  array['11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222']::uuid[],
  'agreeing twice does not add bob twice'
);

select is(
  public.withdraw_task_agreement('d1000000-0000-0000-0000-000000000001'),
  array['11111111-1111-1111-1111-111111111111']::uuid[],
  'bob can withdraw his agreement'
);

select is(
  public.agree_to_task('d1000000-0000-0000-0000-000000000001', (select agreement_version from public.tasks where id = 'd1000000-0000-0000-0000-000000000001')),
  array['11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222']::uuid[],
  'bob agrees again'
);

set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';

select throws_ok(
  $$ select public.agree_to_task('d1000000-0000-0000-0000-000000000001', (select agreement_version from public.tasks where id = 'd1000000-0000-0000-0000-000000000001')) $$,
  'P0002', null,
  'someone outside the project cannot agree to its tasks'
);

set local role anon;
set local request.jwt.claims = '{"role": "anon"}';

select throws_ok(
  $$ select public.agree_to_task('d1000000-0000-0000-0000-000000000001', (select agreement_version from public.tasks where id = 'd1000000-0000-0000-0000-000000000001')) $$,
  '42501', null,
  'signed-out visitors cannot call agree_to_task'
);

-- =====================================================================
-- Changes clear agreement; status drives completed_at
-- =====================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

update public.tasks set status = 'doing' where id = 'd1000000-0000-0000-0000-000000000001';

select is(
  (select cardinality(agreed_by) from public.tasks where id = 'd1000000-0000-0000-0000-000000000001'),
  2,
  'moving a task to doing keeps the agreement'
);

update public.tasks set status = 'done' where id = 'd1000000-0000-0000-0000-000000000001';

select ok(
  (select completed_at is not null from public.tasks where id = 'd1000000-0000-0000-0000-000000000001'),
  'marking a task done records when it was completed'
);

update public.tasks set status = 'doing' where id = 'd1000000-0000-0000-0000-000000000001';

select is(
  (select completed_at from public.tasks where id = 'd1000000-0000-0000-0000-000000000001'),
  null,
  'moving a task out of done clears completed_at'
);

update public.tasks set size = 'L' where id = 'd1000000-0000-0000-0000-000000000001';

select is(
  (select agreed_by from public.tasks where id = 'd1000000-0000-0000-0000-000000000001'),
  array['22222222-2222-2222-2222-222222222222']::uuid[],
  'changing the size clears agreement; only the person who changed it agrees'
);

set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select lives_ok(
  $$ select public.agree_to_task('d1000000-0000-0000-0000-000000000001', (select agreement_version from public.tasks where id = 'd1000000-0000-0000-0000-000000000001')) $$,
  'alice re-agrees to the new size'
);

update public.tasks set owner_id = '11111111-1111-1111-1111-111111111111'
where id = 'd1000000-0000-0000-0000-000000000001';

select is(
  (select agreed_by from public.tasks where id = 'd1000000-0000-0000-0000-000000000001'),
  array['11111111-1111-1111-1111-111111111111']::uuid[],
  'reassigning the task clears agreement too'
);

update public.tasks set due_date = '2027-02-01' where id = 'd1000000-0000-0000-0000-000000000001';

select is(
  (select agreed_by from public.tasks where id = 'd1000000-0000-0000-0000-000000000001'),
  array['11111111-1111-1111-1111-111111111111']::uuid[],
  'changing only the due date keeps the agreement'
);

select throws_ok(
  $$ update public.tasks set completed_at = now() where id = 'd1000000-0000-0000-0000-000000000001' $$,
  '42501', null,
  'a student cannot set completed_at directly'
);

select throws_ok(
  $$ update public.tasks set owner_id = '44444444-4444-4444-4444-444444444444'
     where id = 'd1000000-0000-0000-0000-000000000001' $$,
  '23514', null,
  'a task cannot be given to someone who has not joined'
);

-- =====================================================================
-- Teacher sizing
-- =====================================================================

reset role;
set local request.jwt.claims = '{}';

select lives_ok(
  $$ insert into public.tasks (project_id, title, size, size_source)
     values ('a1000000-0000-0000-0000-000000000001', 'From rubric', 'L', 'rubric') $$,
  'server code (no signed-in user) can add rubric-sized tasks'
);

select * from finish();

rollback;

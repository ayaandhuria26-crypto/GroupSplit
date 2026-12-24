-- Tests for the project settings page: what each person may change, using the
-- same statements the page sends ("returning" is how it knows a change worked).
--
-- Run with:  supabase test db

begin;

create extension if not exists pgtap with schema extensions;

select plan(15);

-- =====================================================================
-- Test data
-- =====================================================================
--   alice  created P1
--   bob    member of P1 (gets removed, then let back in)
--   carol  member of P1 (leaves)

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'alice@school.test', '{"full_name": "Alice"}'),
  ('22222222-2222-2222-2222-222222222222', 'bob@school.test',   '{"full_name": "Bob"}'),
  ('33333333-3333-3333-3333-333333333333', 'carol@school.test', '{"full_name": "Carol"}');

insert into public.projects (id, created_by, name, invite_code) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Cell poster', 'AAAA-1111');

insert into public.members (project_id, user_id, role, joined_at) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'creator', now()),
  ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'member',  now()),
  ('a1000000-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'member',  now());

insert into public.tasks (id, project_id, title, size, size_source, owner_id, status) values
  ('b1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'Research', 'M', 'group_agreed',
   '33333333-3333-3333-3333-333333333333', 'doing'),
  ('b1000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000001', 'Diagram', 'S', 'group_agreed',
   '33333333-3333-3333-3333-333333333333', 'done');

-- =====================================================================
-- Bob didn't start the project
-- =====================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select is_empty(
  $$ update public.projects set name = 'Mine now' where id = 'a1000000-0000-0000-0000-000000000001' returning id $$,
  'a member cannot change the details'
);

select is_empty(
  $$ update public.projects set invite_code = public.new_invite_code()
     where id = 'a1000000-0000-0000-0000-000000000001' returning id $$,
  'a member cannot replace the invite code'
);

select is_empty(
  $$ delete from public.members where user_id = '33333333-3333-3333-3333-333333333333' returning id $$,
  'a member cannot remove a teammate'
);

select is_empty(
  $$ delete from public.projects where id = 'a1000000-0000-0000-0000-000000000001' returning id $$,
  'a member cannot delete the project'
);

-- =====================================================================
-- Alice did
-- =====================================================================

set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select isnt_empty(
  $$ update public.projects set name = 'Plant cell poster', class_name = 'Biology 9', due_date = '2027-02-12'
     where id = 'a1000000-0000-0000-0000-000000000001' returning id $$,
  'the creator can change the details'
);

select isnt_empty(
  $$ update public.projects set invite_code = public.new_invite_code()
     where id = 'a1000000-0000-0000-0000-000000000001' returning id $$,
  'the creator can replace the invite code'
);

select throws_ok(
  $$ select public.join_project('AAAA-1111') $$,
  'P0002', null, 'the old code stops working'
);

select isnt_empty(
  $$ delete from public.members where user_id = '22222222-2222-2222-2222-222222222222' returning id $$,
  'the creator can remove a teammate'
);

select isnt_empty(
  $$ delete from public.project_removals where user_id = '22222222-2222-2222-2222-222222222222' returning user_id $$,
  'the creator can let them back in'
);

-- =====================================================================
-- Carol leaves
-- =====================================================================

set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';

select isnt_empty(
  $$ delete from public.members where user_id = '33333333-3333-3333-3333-333333333333' returning id $$,
  'anyone can leave, and is told that it worked'
);

select is_empty(
  $$ select id from public.projects $$,
  'after leaving, the project is out of reach'
);

set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select is(
  (select owner_id from public.tasks where title = 'Research'),
  null, 'an unfinished task goes back to the group'
);

select is(
  (select owner_id from public.tasks where title = 'Diagram'),
  '33333333-3333-3333-3333-333333333333', 'a finished task keeps its owner'
);

select is_empty(
  $$ select user_id from public.project_removals $$,
  'leaving on your own is not recorded as being removed'
);

select isnt_empty(
  $$ delete from public.projects where id = 'a1000000-0000-0000-0000-000000000001' returning id $$,
  'the creator can delete the project'
);

select * from finish();
rollback;

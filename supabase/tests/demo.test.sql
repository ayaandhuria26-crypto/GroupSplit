-- Tests for developer mode: supabase/migrations/20261224000000_report_and_submission.sql.
--
-- Run with:  supabase test db

begin;

create extension if not exists pgtap with schema extensions;

select plan(13);

-- =====================================================================
-- Who can have an account
-- =====================================================================

insert into public.demo_accounts (email) values ('visitor-1@demo.invalid');

select lives_ok(
  $$ insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
       ('11111111-1111-1111-1111-111111111111', 'alice@school.test', '{"provider": "google"}', '{"full_name": "Alice"}') $$,
  'signing in with Google makes an account'
);
select throws_ok(
  $$ insert into auth.users (email, raw_app_meta_data) values ('stranger@mail.test', '{"provider": "email"}') $$,
  '42501', null, 'an email and a password do not'
);
select lives_ok(
  $$ insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
       ('22222222-2222-2222-2222-222222222222', 'visitor-1@demo.invalid', '{"provider": "email"}', '{"name": "Maya"}') $$,
  'unless the server announced it as a demo account'
);
select results_eq(
  $$ select name, is_demo from public.profiles order by name $$,
  $$ values ('Alice', false), ('Maya', true) $$,
  'demo accounts are marked'
);

-- =====================================================================
-- Demo and real stay apart
-- =====================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select public.create_project('Real project');

set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';
select public.create_project('Demo project');

reset role;
select results_eq(
  $$ select name, is_demo from public.projects order by name $$,
  $$ values ('Demo project', true), ('Real project', false) $$,
  'a demo account makes demo projects'
);
update public.projects set invite_code = 'AAAA-1111' where name = 'Real project';
update public.projects set invite_code = 'BBBB-2222' where name = 'Demo project';

set local role authenticated;
select throws_ok(
  $$ select public.join_project('AAAA-1111') $$, 'P0002', null, 'a demo account cannot join a real project'
);
select throws_ok(
  $$ update public.projects set is_demo = false $$, '42501', null, 'or make its own project a real one'
);
select throws_ok(
  $$ update public.profiles set is_demo = false $$, '42501', null, 'or itself a real person'
);
select is((select is_demo from public.profiles), true, 'it can see that it is a demo account');

set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select throws_ok(
  $$ select public.join_project('BBBB-2222') $$, 'P0002', null, 'and nobody real can join a demo'
);
select throws_ok($$ select * from public.demo_accounts $$, '42501', null, 'the list of demo accounts is private');

reset role;
insert into public.linked_items (project_id, provider, external_id)
select id, 'google', 'doc-' || name from public.projects;
select is(
  (select string_agg(external_id, ',') from public.claim_snapshot_items(10, 0)),
  'doc-Real project', 'made-up files are never looked up at Google'
);

-- =====================================================================
-- Too many tries
-- =====================================================================

insert into public.demo_tries (tried_at) values (now() - interval '16 minutes'), (now() - interval '14 minutes');
select is(public.count_demo_try(), 2, 'this try and the one 14 minutes ago count');

select * from finish();
rollback;

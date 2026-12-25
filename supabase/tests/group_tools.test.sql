-- Tests for supabase/migrations/20261225000000_group_tools.sql.
--
-- Run with:  supabase test db

begin;

create extension if not exists pgtap with schema extensions;

select plan(73);

-- =====================================================================
-- Test data
-- =====================================================================
--   alice  student, created P1
--   bob    student, member of P1
--   carol  student, created P2, not in P1
--   tess   has a class, and no project

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'alice@school.test', '{"full_name": "Alice"}'),
  ('22222222-2222-2222-2222-222222222222', 'bob@school.test',   '{"full_name": "Bob"}'),
  ('33333333-3333-3333-3333-333333333333', 'carol@school.test', '{"full_name": "Carol"}'),
  ('55555555-5555-5555-5555-555555555555', 'tess@school.test',  '{"full_name": "Tess"}');

insert into public.projects (id, created_by, name, invite_code) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Cell poster', 'AAAA-1111'),
  ('a2000000-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'Carol solo', 'BBBB-2222');

insert into public.members (project_id, user_id, role, joined_at) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'creator', now()),
  ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'member',  now()),
  ('a2000000-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'creator', now());

insert into public.tasks (id, project_id, title, size, size_source, owner_id) values
  ('d1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'Draw the cell', 'M', 'group_agreed',
   '22222222-2222-2222-2222-222222222222'),
  ('d2000000-0000-0000-0000-000000000002', 'a2000000-0000-0000-0000-000000000002', 'Carol task', 'L', 'group_agreed', null);

insert into public.linked_items (id, project_id, provider, external_id, title) values
  ('f1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'google', 'doc-1', 'Report'),
  ('f2000000-0000-0000-0000-000000000002', 'a2000000-0000-0000-0000-000000000002', 'google', 'doc-2', 'Other');

insert into public.messages (id, project_id, task_id, sender_id, body, sent_at) values
  ('e1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', null,
   '11111111-1111-1111-1111-111111111111', 'First', now() - interval '3 hours'),
  ('e1000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000001', null,
   '11111111-1111-1111-1111-111111111111', 'Second', now() - interval '2 hours'),
  ('e1000000-0000-0000-0000-000000000003', 'a1000000-0000-0000-0000-000000000001', null,
   '11111111-1111-1111-1111-111111111111', 'Third', now() - interval '1 hour'),
  ('e1000000-0000-0000-0000-000000000004', 'a1000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-000000000001',
   '11111111-1111-1111-1111-111111111111', 'About the cell', now() - interval '3 hours');

-- =====================================================================
-- Rights
-- =====================================================================

select is(
  (select count(*)::int from information_schema.role_table_grants where table_schema = 'public' and grantee = 'anon'),
  0, 'someone who is not signed in has no rights to any table'
);
set local role anon;
select is((select count(id)::int from public.projects), 0, 'the request that keeps the database awake works, and gets no rows');

-- =====================================================================
-- Chat
-- =====================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select lives_ok(
  $$ select public.mark_messages_seen('e1000000-0000-0000-0000-000000000002') $$,
  'a member can say how far they have read'
);
select is(
  (select array_agg(body order by sent_at) from public.messages where '22222222-2222-2222-2222-222222222222' = any (seen_by)),
  array['First', 'Second'],
  'only messages of the same conversation, up to that one, are seen'
);

select public.mark_messages_seen('e1000000-0000-0000-0000-000000000003');
select public.mark_messages_seen('e1000000-0000-0000-0000-000000000003');
select is(
  (select cardinality(seen_by) from public.messages where id = 'e1000000-0000-0000-0000-000000000001'), 1,
  'nobody is in the list twice'
);

select lives_ok(
  $$ insert into public.messages (project_id, task_id, sender_id, body)
     values ('a1000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-000000000001',
             '22222222-2222-2222-2222-222222222222', 'On it') $$,
  'a member can comment on a task'
);
select throws_ok(
  $$ insert into public.messages (project_id, task_id, sender_id, body)
     values ('a1000000-0000-0000-0000-000000000001', 'd2000000-0000-0000-0000-000000000002',
             '22222222-2222-2222-2222-222222222222', 'Wrong project') $$,
  '42501', null, 'a comment cannot be about a task of another project'
);

delete from public.messages where id = 'e1000000-0000-0000-0000-000000000001';
select is(
  (select count(*)::int from public.messages where id = 'e1000000-0000-0000-0000-000000000001'), 1,
  'nobody can delete what someone else wrote'
);
delete from public.messages where body = 'On it';
select is((select count(*)::int from public.messages where body = 'On it'), 0, 'people can delete their own message');

select lives_ok(
  $$ insert into public.messages (id, project_id, sender_id, body)
     values ('e1000000-0000-0000-0000-000000000005', 'a1000000-0000-0000-0000-000000000001',
             '22222222-2222-2222-2222-222222222222', 'Sent once') $$,
  'the browser can give a message its id'
);
select throws_ok(
  $$ insert into public.messages (id, project_id, sender_id, body)
     values ('e1000000-0000-0000-0000-000000000005', 'a1000000-0000-0000-0000-000000000001',
             '22222222-2222-2222-2222-222222222222', 'Sent once') $$,
  '23505', null, 'so trying again cannot send it twice'
);
select throws_ok(
  $$ insert into public.messages (project_id, sender_id, body)
     select 'a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Spam ' || n
     from generate_series(1, 40) n $$,
  'GS429', null, 'nobody sends 40 messages in a minute'
);
select lives_ok(
  $$ insert into public.messages (project_id, sender_id, body)
     select 'a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Fast ' || n
     from generate_series(1, 20) n $$,
  'typing fast is fine'
);
delete from public.messages where body like 'Fast %';

set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';
select throws_ok(
  $$ select public.mark_messages_seen('e1000000-0000-0000-0000-000000000003') $$,
  'P0002', null, 'someone outside the project cannot mark its messages'
);

-- =====================================================================
-- Reminders
-- =====================================================================

reset role;
insert into public.nudges (id, project_id, to_id, task_id, type) values
  ('b1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222',
   'd1000000-0000-0000-0000-000000000001', 'notification');

set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select throws_ok(
  $$ insert into public.nudges (project_id, from_id, to_id, type)
     values ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
             '22222222-2222-2222-2222-222222222222', 'urgent') $$,
  '42501', null, 'nobody can get around the limits by writing a ping themselves'
);
update public.tasks set status = 'doing' where id = 'd1000000-0000-0000-0000-000000000001';
reset role;
select is(
  (select status from public.nudges where id = 'b1000000-0000-0000-0000-000000000001'), 'sent',
  'a teammate who starts the task does not answer for its owner'
);

update public.tasks set status = 'todo' where id = 'd1000000-0000-0000-0000-000000000001';
set local role authenticated;
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';
update public.tasks set status = 'doing' where id = 'd1000000-0000-0000-0000-000000000001';
reset role;
select ok(
  (select status = 'answered' and answered_at is not null from public.nudges where id = 'b1000000-0000-0000-0000-000000000001'),
  'starting the task answers the reminder'
);

-- =====================================================================
-- Check-ins
-- =====================================================================

set local role authenticated;
select throws_ok(
  $$ insert into public.checkins (project_id, user_id, did)
     values ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', '') $$,
  '23514', null, 'an empty check-in is refused'
);
insert into public.checkins (project_id, user_id, did) values
  ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Drew the cell');

-- =====================================================================
-- "We worked on this together"
-- =====================================================================

select lives_ok(
  $$ insert into public.together_tags (project_id, linked_item_id, section_ref, tagged_by, tagged_user_id)
     values ('a1000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', '2027-01-12',
             '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111') $$,
  'a member can say that they worked with a teammate'
);
select throws_ok(
  $$ insert into public.together_tags (project_id, linked_item_id, section_ref, tagged_by, tagged_user_id)
     values ('a1000000-0000-0000-0000-000000000001', 'f2000000-0000-0000-0000-000000000002', '2027-01-12',
             '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111') $$,
  '42501', null, 'the file has to be in the project'
);
select throws_ok(
  $$ insert into public.together_tags (project_id, linked_item_id, section_ref, tagged_by, tagged_user_id)
     values ('a1000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', '2027-01-12',
             '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333') $$,
  '42501', null, 'the teammate has to be in the project'
);
select throws_ok(
  $$ insert into public.together_tags (project_id, linked_item_id, section_ref, tagged_by, tagged_user_id)
     values ('a1000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', '2027-01-13',
             '22222222-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222') $$,
  '23514', null, 'nobody works together with themselves'
);

update public.together_tags set confirmed_at = now();
select is((select count(*)::int from public.together_tags where confirmed_at is not null), 0,
  'the one who said it cannot confirm it too');

reset role;
create temporary table before_confirming as
  select public.project_fingerprint('a1000000-0000-0000-0000-000000000001') as print;
set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
update public.together_tags set confirmed_at = now();
select is((select count(*)::int from public.together_tags where confirmed_at is not null), 1, 'the teammate can confirm it');
reset role;
select ok(public.project_fingerprint('a1000000-0000-0000-0000-000000000001') <> (select print from before_confirming),
  'the report is made again after that');

set local role authenticated;
delete from public.together_tags;
select is((select count(*)::int from public.together_tags), 0, 'the teammate can say no, which removes it');

-- =====================================================================
-- Uploads
-- =====================================================================

reset role;
insert into public.stored_files (id, project_id, user_id, provider, object_key, size_bytes) values
  ('91000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'supabase', 'k1', 10);
insert into public.uploads (project_id, user_id, stored_file_id, title, about, mime_type) values
  ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', '91000000-0000-0000-0000-000000000001',
   'Poster', 'Drew it on paper', 'image/jpeg');

set local role authenticated;
select is((select count(*)::int from public.uploads), 1, 'the group sees what a teammate uploaded');
select is(
  (select string_agg(privilege_type, ' ') from information_schema.role_table_grants
   where table_schema = 'public' and table_name = 'uploads' and grantee in ('anon', 'authenticated')),
  'SELECT', 'and can only read the list'
);
select throws_ok(
  $$ insert into public.uploads (project_id, user_id, stored_file_id, title, about, mime_type)
     values ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
             '91000000-0000-0000-0000-000000000001', 'x', 'x', 'text/html') $$,
  '42501', null, 'only the server writes uploads'
);
set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';
select is((select count(*)::int from public.uploads), 0, 'nobody else sees it');

-- The free plan holds 1 GB for everyone together.
reset role;
insert into public.stored_files (project_id, user_id, provider, object_key, size_bytes) values
  ('a2000000-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'supabase', 'k2', 799 * 1024 * 1024);
select is(
  public.reserve_stored_file('11111111-1111-1111-1111-111111111111', 'a1000000-0000-0000-0000-000000000001',
    'supabase', 'k3', 2 * 1024 * 1024, 50 * 1024 * 1024),
  null, 'uploads stop before the space of the whole site is full'
);
select ok(
  public.reserve_stored_file(null, 'a1000000-0000-0000-0000-000000000001', 'supabase', 'k4', 2 * 1024 * 1024, 20 * 1024 * 1024) is not null,
  'a project can still be turned in then'
);
set local role authenticated;

-- =====================================================================
-- Classes
-- =====================================================================

set local request.jwt.claims = '{"sub": "55555555-5555-5555-5555-555555555555", "role": "authenticated"}';
select lives_ok($$ select public.create_class('Biology 9') $$, 'anyone can make a class');
update public.classes set scoring_settings =
  '{"weights": {"content": 50, "tasks": 25, "peer": 15, "activity": 5, "communication": 5}}';
select throws_ok(
  $$ update public.classes set scoring_settings = '{"weights": {"content": 100}}' $$,
  '23514', null, 'a class cannot have weights that make no sense'
);
select throws_ok($$ update public.classes set code = 'EASY-0000' $$, '42501', null, 'nobody picks their own code');
reset role;
update public.classes set code = 'CCCC-3333';

set local role authenticated;
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';
select throws_ok(
  $$ select public.join_class('a1000000-0000-0000-0000-000000000001', 'CCCC-3333') $$,
  '42501', null, 'only the person who started the project adds it to a class'
);

set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select throws_ok(
  $$ select public.join_class('a1000000-0000-0000-0000-000000000001', 'NOPE-0000') $$,
  'P0002', null, 'a wrong code finds nothing'
);
select lives_ok($$ select public.join_class('a1000000-0000-0000-0000-000000000001', ' cccc-3333 ') $$, 'the right code works');
select is(
  (select class_name || ' ' || (scoring_weights ->> 'content') from public.projects), 'Biology 9 50',
  'the project takes over the name and the scoring of the class'
);
select is((select name from public.profiles where id = '55555555-5555-5555-5555-555555555555'), 'Tess',
  'the group can see who the teacher is');
select is((select count(*)::int from public.audit_log where action = 'class_joined'), 1, 'joining is written down for the group');

set local request.jwt.claims = '{"sub": "55555555-5555-5555-5555-555555555555", "role": "authenticated"}';
select is((select array_agg(name) from public.projects), array['Cell poster'], 'the teacher sees that project and no other');
select is((select count(*)::int from public.messages), 0, 'but not what the group writes to each other');
update public.classes set name = 'Biology 10';
select is((select class_name from public.projects), 'Biology 10', 'a new name for the class shows on its projects');
reset role;
update public.projects set invite_code = 'AAAA-1111' where id = 'a1000000-0000-0000-0000-000000000001';
set local role authenticated;
select throws_ok($$ select public.join_project('AAAA-1111') $$, 'GS410', null, 'the teacher cannot join the group as a member');

set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';
select public.create_class('My own class');
select throws_ok(
  $$ select public.join_class('a2000000-0000-0000-0000-000000000002',
       (select code from public.classes where name = 'My own class')) $$,
  'GS410', null, 'nobody can be the teacher of their own group'
);

-- What a group writes to each other stays in the group.
set local request.jwt.claims = '{"sub": "55555555-5555-5555-5555-555555555555", "role": "authenticated"}';
select is((select count(*)::int from public.projects where id = 'a1000000-0000-0000-0000-000000000001'), 1,
  'the teacher sees the project');
select is(
  (select count(*)::int from public.messages) + (select count(*)::int from public.checkins) + (select count(*)::int from public.nudges),
  0, 'the teacher cannot read the chat, the check-ins or the reminders');
select is((select count(*)::int from public.tasks) + (select count(*)::int from public.audit_log), 0,
  'or the tasks, and who changed them');

set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select ok((select count(*) > 0 from public.checkins where user_id = '22222222-2222-2222-2222-222222222222'),
  'a member sees the check-ins of the group');
select is((select count(*)::int from public.nudges where id = 'b1000000-0000-0000-0000-000000000001'), 0,
  'a reminder is only for the person who gets it');
select lives_ok($$ select public.leave_class('a1000000-0000-0000-0000-000000000001') $$, 'a project can leave the class');
select public.join_class('a1000000-0000-0000-0000-000000000001', 'CCCC-3333');
set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';
select throws_ok($$ select public.leave_class('a1000000-0000-0000-0000-000000000001') $$, '42501', null,
  'a stranger cannot take a project out of its class');
set local request.jwt.claims = '{"sub": "55555555-5555-5555-5555-555555555555", "role": "authenticated"}';
select lives_ok($$ select public.leave_class('a1000000-0000-0000-0000-000000000001') $$, 'the teacher can take a project out too');
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select is((select scoring_weights ->> 'content' from public.projects), '35', 'and is scored the usual way again');
set local request.jwt.claims = '{"sub": "55555555-5555-5555-5555-555555555555", "role": "authenticated"}';
select is((select count(*)::int from public.projects), 0, 'then the teacher no longer sees it');

-- Deleting a class takes all its projects out.
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select public.join_class('a1000000-0000-0000-0000-000000000001', 'CCCC-3333');
set local request.jwt.claims = '{"sub": "55555555-5555-5555-5555-555555555555", "role": "authenticated"}';
delete from public.classes where code = 'CCCC-3333';
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select is((select scoring_weights ->> 'content' from public.projects), '35',
  'a class that is deleted no longer decides how its projects are scored');
select is(
  (select count(*)::int from public.audit_log where action = 'class_left' and actor_id is null and details ->> 'by_teacher' = 'true'),
  1, 'and the group can read what happened');

reset role;
insert into public.classes (id, teacher_id, name) values
  ('c1000000-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'Chemistry');
update public.projects set class_id = 'c1000000-0000-0000-0000-000000000001' where id = 'a1000000-0000-0000-0000-000000000001';
select lives_ok($$ delete from auth.users where id = '55555555-5555-5555-5555-555555555555' $$,
  'a teacher can delete their account while projects are in their class');

-- =====================================================================
-- Moving the date of a late task
-- =====================================================================

create temporary table days as select (now() at time zone 'America/New_York')::date as today;
grant select on days to authenticated;

update public.tasks set due_date = (select today from days) where id = 'd1000000-0000-0000-0000-000000000001';
update public.tasks
set agreed_by = '{11111111-1111-1111-1111-111111111111,22222222-2222-2222-2222-222222222222}', agreement_version = 5
where id = 'd1000000-0000-0000-0000-000000000001';

set local role authenticated;
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';
update public.tasks set due_date = (select today + 1 from days) where id = 'd1000000-0000-0000-0000-000000000001';
select is(
  (select cardinality(agreed_by) || ' ' || agreement_version from public.tasks where id = 'd1000000-0000-0000-0000-000000000001'),
  '2 5', 'a date that is still to come can move'
);
update public.tasks set due_date = (select today - 1 from days) where id = 'd1000000-0000-0000-0000-000000000001';
select is(
  (select agreed_by::text || agreement_version from public.tasks where id = 'd1000000-0000-0000-0000-000000000001'),
  '{22222222-2222-2222-2222-222222222222}6', 'nobody makes a task late without the group agreeing again'
);
reset role;
update public.tasks set agreed_by = '{11111111-1111-1111-1111-111111111111,22222222-2222-2222-2222-222222222222}'
where id = 'd1000000-0000-0000-0000-000000000001';
set local role authenticated;
update public.tasks set due_date = (select today + 7 from days), title = 'Draw a cell'
where id = 'd1000000-0000-0000-0000-000000000001';
select is(
  (select agreed_by::text || agreement_version from public.tasks where id = 'd1000000-0000-0000-0000-000000000001'),
  '{22222222-2222-2222-2222-222222222222}7', 'or gives a late one more time'
);
select is(
  (select array_agg(concat_ws(' ', details ->> 'title', (details ->> 'from')::date - today, (details ->> 'to')::date - today) order by a.id)
   from public.audit_log a, days where action = 'task_date_moved' and actor_id = '22222222-2222-2222-2222-222222222222'),
  array['Draw the cell 1 -1', 'Draw the cell -1 7'], 'and the group can read which date it was'
);
update public.tasks set due_date = null where id = 'd1000000-0000-0000-0000-000000000001';
select is(
  (select count(*)::int from public.audit_log where action = 'task_date_moved'), 2, 'taking a date away in time is not written down'
);

-- =====================================================================
-- Dates and texts that would stop a page or the report from opening
-- =====================================================================

set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select throws_ok($$ update public.profiles set name = repeat('x', 501) $$, '23514', null, 'a name is not as long as a book');
select throws_ok($$ update public.projects set class_name = repeat('x', 121) $$, '23514', null, 'nor is the name of a class');
select throws_ok(
  $$ update public.tasks set description = repeat('x', 2001) where project_id = 'a1000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'nor what a task is about'
);
select throws_ok(
  $$ insert into public.excused_days (project_id, user_id, day, reason)
     values ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '2027-01-12', repeat('x', 201)) $$,
  '23514', null, 'nor the reason for a day off'
);
select throws_ok($$ update public.projects set due_date = '9999-12-31' $$, '23514', null, 'a project is due in this century');
select throws_ok(
  $$ update public.tasks set due_date = 'infinity' where project_id = 'a1000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'so is a task'
);
select throws_ok(
  $$ insert into public.excused_days (project_id, user_id, day)
     values ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '-infinity') $$,
  '23514', null, 'a day off is a real day'
);
select throws_ok(
  $$ insert into public.together_tags (project_id, linked_item_id, section_ref, tagged_by, tagged_user_id)
     values ('a1000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', '2027-02-30',
             '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222') $$,
  '22008', null, 'and so is the day two people worked together'
);

-- =====================================================================
-- A project that is turned in
-- =====================================================================

reset role;
update public.projects set status = 'submitted' where id = 'a1000000-0000-0000-0000-000000000001';
set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
delete from public.messages where id = 'e1000000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.messages where id = 'e1000000-0000-0000-0000-000000000001'), 1,
  'messages of a project that is turned in stay');

select * from finish();
rollback;

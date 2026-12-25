-- Tests for supabase/migrations/20261226000000_planning.sql.
--
-- Run with:  supabase test db

begin;

create extension if not exists pgtap with schema extensions;

select plan(34);

--   alice  student, created P1
--   bob    student, member of P1
--   carol  student, not in P1
--   tess   the teacher of the class that P1 is in

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'alice@school.test', '{"full_name": "Alice"}'),
  ('22222222-2222-2222-2222-222222222222', 'bob@school.test',   '{"full_name": "Bob"}'),
  ('33333333-3333-3333-3333-333333333333', 'carol@school.test', '{"full_name": "Carol"}'),
  ('55555555-5555-5555-5555-555555555555', 'tess@school.test',  '{"full_name": "Tess"}');

insert into public.classes (id, teacher_id, name) values
  ('c1000000-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'Biology');
insert into public.projects (id, created_by, name, class_id) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Cell poster',
   'c1000000-0000-0000-0000-000000000001');
insert into public.members (project_id, user_id, role, joined_at) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'creator', now()),
  ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'member',  now());

-- =====================================================================
-- Who may do what at all
-- =====================================================================

select is(
  (select string_agg(table_name || ' ' || lower(privilege_type), ', ' order by table_name, privilege_type)
   from information_schema.role_table_grants
   where table_schema = 'public' and grantee = 'authenticated'
     and table_name in ('statuses', 'meetings', 'meeting_answers', 'push_devices')),
  'meeting_answers insert, meeting_answers select, meeting_answers update, '
  || 'meetings delete, meetings insert, meetings select, '
  || 'push_devices delete, push_devices select, '
  || 'statuses delete, statuses insert, statuses select, statuses update',
  'a signed-in person has these rights and no others'
);
select is(
  (select count(*)::int from information_schema.role_table_grants
   where table_schema = 'public' and grantee = 'anon' and table_name in ('statuses', 'meetings', 'meeting_answers', 'push_devices')),
  0, 'someone who is not signed in has none'
);

-- =====================================================================
-- Status
-- =====================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select lives_ok(
  $$ insert into public.statuses (project_id, user_id, kind, note)
     values ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'stuck', 'The photos') $$,
  'a member can say that they are stuck'
);
select throws_ok(
  $$ insert into public.statuses (project_id, user_id, kind)
     values ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'stuck') $$,
  '42501', null, 'nobody can say it for a teammate'
);
select throws_ok(
  $$ update public.statuses set kind = 'busy' where user_id = '22222222-2222-2222-2222-222222222222' $$,
  '23514', null, 'being busy needs a last day'
);
select throws_ok(
  $$ update public.statuses set kind = 'busy', until_day = 'infinity' $$, '23514', null, 'and a day that comes'
);

set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select is((select note from public.statuses), 'The photos', 'teammates see it');
update public.statuses set note = 'Changed by Alice';
delete from public.statuses;
select is((select note from public.statuses), 'The photos', 'teammates cannot change it or take it away');

set local request.jwt.claims = '{"sub": "55555555-5555-5555-5555-555555555555", "role": "authenticated"}';
select is((select count(*)::int from public.projects), 1, 'the teacher sees the project');
select is((select count(*)::int from public.statuses), 0, 'the teacher does not see who is stuck');

-- =====================================================================
-- Meetings
-- =====================================================================

set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';
select lives_ok(
  $$ insert into public.meetings (id, project_id, created_by, topic, first_day, days, first_hour, last_hour)
     values ('b1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001',
             '22222222-2222-2222-2222-222222222222', 'Slides', '2027-02-21', 5, 15, 21) $$,
  'a member can ask for a meeting'
);
select throws_ok(
  $$ insert into public.meetings (project_id, created_by, topic, first_day, days, first_hour, last_hour)
     values ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Again', '2027-02-21', 5, 15, 21) $$,
  '23505', null, 'a group looks for one time at a time'
);
select throws_ok(
  $$ insert into public.meetings (project_id, created_by, topic, first_day, days, first_hour, last_hour)
     values ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Late', '2027-02-21', 5, 21, 15) $$,
  '23514', null, 'the hours have to be the right way around'
);
delete from public.meetings;
select throws_ok(
  $$ insert into public.meetings (project_id, created_by, topic, first_day, days, first_hour, last_hour)
     values ('a1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Never', 'infinity', 5, 15, 21) $$,
  '23514', null, 'the first day is a real day'
);
insert into public.meetings (id, project_id, created_by, topic, first_day, days, first_hour, last_hour)
values ('b1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001',
        '22222222-2222-2222-2222-222222222222', 'Slides', '2027-02-21', 5, 15, 21);
select throws_ok($$ update public.meetings set picked = '2027-02-30T16' $$, '22008', null, 'so is the day of the meeting');
select throws_ok(
  $$ update public.meetings set topic = 'Something else' $$, '42501', null, 'the question stays the same after it was asked'
);

select lives_ok(
  $$ insert into public.meeting_answers (meeting_id, user_id, free)
     values ('b1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', '{2027-02-21T15,2027-02-21T16}') $$,
  'a member can say when they are free'
);
select throws_ok(
  $$ insert into public.meeting_answers (meeting_id, user_id, free)
     values ('b1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '{}') $$,
  '42501', null, 'nobody can answer for a teammate'
);
select throws_ok(
  $$ update public.meeting_answers set free = '{tomorrow}' $$, '23514', null, 'only hours count as an answer'
);
select lives_ok($$ update public.meeting_answers set free = '{}' $$, 'someone can be free at none of the hours');

set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';
select is((select count(*)::int from public.meetings) + (select count(*)::int from public.meeting_answers), 0,
  'a stranger sees no meetings and no answers');
select throws_ok(
  $$ insert into public.meeting_answers (meeting_id, user_id, free)
     values ('b1000000-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', '{}') $$,
  '42501', null, 'a stranger cannot answer'
);
set local request.jwt.claims = '{"sub": "55555555-5555-5555-5555-555555555555", "role": "authenticated"}';
select is((select count(*)::int from public.meetings), 0, 'the teacher does not see the meetings');

set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select lives_ok($$ update public.meetings set picked = '2027-02-21T16' $$, 'any member can pick the hour');
update public.meetings set picked = '2027-02-21T17';
select is((select picked from public.meetings), '2027-02-21T16', 'an hour that is set stays set');
select lives_ok(
  $$ insert into public.meetings (project_id, created_by, topic, first_day, days, first_hour, last_hour)
     values ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Talk', '2027-02-28', 3, 15, 21) $$,
  'then the group can look for the next one'
);
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';
delete from public.meetings where topic = 'Talk';
select is((select count(*)::int from public.meetings where topic = 'Talk'), 1, 'only whoever asked, or started the project, cancels it');

-- now() stands still in here, so the hours are counted from it.
reset role;
update public.meetings
set days = 1, first_hour = 0,
    first_day = (now() at time zone 'America/New_York')::date,
    last_hour = extract(hour from now() at time zone 'America/New_York')::int + 1
where topic = 'Talk';
update public.meetings set first_day = first_day + 1 where topic = 'Talk';
set local role authenticated;
delete from public.meetings where topic = 'Talk';
select is((select count(*)::int from public.meetings where topic = 'Talk'), 1, 'also when only the last hours are left');
reset role;
update public.meetings set first_day = first_day - 1 where topic = 'Talk';
set local role authenticated;
delete from public.meetings where topic = 'Talk';
select is((select count(*)::int from public.meetings where topic = 'Talk'), 0, 'once the last hour has started, anyone can make room for the next question');

-- =====================================================================
-- Several tasks at once
-- =====================================================================

insert into public.tasks (project_id, title, size, size_source) values
  ('a1000000-0000-0000-0000-000000000001', 'First', 'S', 'group_agreed'),
  ('a1000000-0000-0000-0000-000000000001', 'Second', 'M', 'group_agreed'),
  ('a1000000-0000-0000-0000-000000000001', 'Third', 'L', 'group_agreed');
select is((select array_agg(title order by created_at) from public.tasks), array['First', 'Second', 'Third'],
  'tasks that are saved together keep their order');

-- =====================================================================
-- Devices
-- =====================================================================

select throws_ok(
  $$ insert into public.push_devices (user_id, endpoint, p256dh, auth)
     values ('22222222-2222-2222-2222-222222222222', 'https://example.com/steal', 'a', 'b') $$,
  '42501', null, 'a browser cannot save an address by itself'
);
reset role;
insert into public.push_devices (user_id, endpoint, p256dh, auth) values
  ('22222222-2222-2222-2222-222222222222', 'https://push.test/bob', 'a', 'b');
set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select is((select count(*)::int from public.push_devices), 0, 'nobody sees the devices of others');
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';
delete from public.push_devices;
reset role;
select is((select count(*)::int from public.push_devices), 0, 'people can remove their own device');

insert into public.push_devices (user_id, endpoint, p256dh, auth, created_at)
select '22222222-2222-2222-2222-222222222222', 'https://push.test/' || n, 'a', 'b', now() + n * interval '1 minute'
from generate_series(1, 12) n;
select is((select count(*) || ' ' || min(created_at - now()) from public.push_devices), '10 00:03:00',
  'only the 10 newest devices of a person are kept');

select * from finish();
rollback;

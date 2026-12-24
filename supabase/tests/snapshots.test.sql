-- Tests for supabase/migrations/20261222020000_snapshot_tracking.sql.
--
-- Run with:  supabase test db

begin;

create extension if not exists pgtap with schema extensions;

select plan(14);

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'alice@school.test', '{"full_name": "Alice"}'),
  ('33333333-3333-3333-3333-333333333333', 'carol@school.test', '{"full_name": "Carol"}');

insert into public.projects (id, created_by, name, status) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Cell poster', 'active'),
  ('a2000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Old one', 'archived');

insert into public.members (project_id, user_id, role, joined_at) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'creator', now());

insert into public.linked_items (id, project_id, provider, external_id, title, linked_by, linked_at) values
  ('b1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'google', 'doc-1', 'Draft',
   '11111111-1111-1111-1111-111111111111', '2027-01-10T09:00:00Z'),
  ('b2000000-0000-0000-0000-000000000002', 'a2000000-0000-0000-0000-000000000002', 'google', 'doc-2', 'Old',
   '11111111-1111-1111-1111-111111111111', '2027-01-10T09:00:00Z');

select is(
  (select string_agg(external_id, ',') from public.claim_snapshot_items(10, 100)),
  'doc-1',
  'only files in active projects are claimed'
);
select is(
  (select count(*)::int from public.claim_snapshot_items(10, 100)), 0,
  'a file just claimed is not handed out again'
);

select public.record_tracking_failure('b1000000-0000-0000-0000-000000000001', 'google_disconnected');
select public.record_tracking_failure('b1000000-0000-0000-0000-000000000001', 'google_disconnected');
select is((select count(*)::int from public.tracking_gaps), 1, 'repeated failures keep one open gap');
select is(
  (select gap_from from public.tracking_gaps), '2027-01-10T09:00:00Z'::timestamptz,
  'a gap before the first check starts when the file was linked'
);

select public.record_snapshot_check(
  'b1000000-0000-0000-0000-000000000001', null, '2027-01-10T10:00:00Z', '2027-01-10T09:59:00Z', 'Final', 'hash1', '\x1f8b',
  '7', '[{"user_id": "11111111-1111-1111-1111-111111111111", "email": null, "type": "edit", "occurred_at": "2027-01-10T09:59:00Z", "size": 12}]',
  '2027-01-10T09:00:00Z'
);

select is((select count(*)::int from public.snapshots), 1, 'the snapshot is saved');
select is((select size_of_change from public.activity_events), 12, 'the edit is saved');
select is((select title from public.linked_items where external_id = 'doc-1'), 'Final', 'the title follows Google');
select is(
  (select array_agg(gap_to) from public.tracking_gaps), array['2027-01-10T10:00:00Z'::timestamptz],
  'a successful check closes the gap and adds no second one'
);

select public.record_snapshot_check(
  'b1000000-0000-0000-0000-000000000001', '2027-01-10T09:59:00Z', '2027-01-10T13:00:00Z', '2027-01-10T12:00:00Z', 'Final', 'hash1',
  p_paused_from => '2027-01-10T10:00:00Z'
);
select is((select count(*)::int from public.snapshots), 1, 'unchanged text saves no second snapshot');
select is(
  (select count(*)::int from public.tracking_gaps where reason = 'checks_paused'), 1,
  'a long pause is recorded as not tracked'
);

set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select is((select count(*)::int from public.tracking_state), 1, 'a member sees the tracking status');
select throws_ok(
  $$ select * from public.claim_snapshot_items(10, 0) $$, '42501', null, 'users cannot run the job functions'
);
select throws_ok(
  $$ select public.record_tracking_failure('b1000000-0000-0000-0000-000000000001', 'fake') $$,
  '42501', null, 'users cannot invent tracking gaps'
);

set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';
select is((select count(*)::int from public.tracking_state), 0, 'an outsider sees no tracking status');

select * from finish();

rollback;

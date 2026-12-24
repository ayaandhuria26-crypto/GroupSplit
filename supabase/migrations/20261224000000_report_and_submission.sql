-- The report, turning in, and developer mode (SPEC features 7, 8 and 8b).
-- Checked by supabase/tests/report.test.sql and supabase/tests/demo.test.sql.

-- =====================================================================
-- Saved copies: when was the file last looked at before this one?
-- =====================================================================

-- 300 new words in 2 minutes were not typed. 300 new words in an hour may be.
alter table public.snapshots add column previous_check_at timestamptz;

create or replace function public.record_snapshot_check(
  p_linked_item_id       uuid,
  p_expected_modified_at timestamptz,
  p_checked_at           timestamptz,
  p_file_modified_at     timestamptz,
  p_title                text,
  p_content_sha256       text,
  p_content_gz           bytea default null,
  p_revision_ref         text default null,
  p_events               jsonb default '[]',
  p_paused_from          timestamptz default null
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_project_id uuid;
  v_modified_at timestamptz;
  v_last_check timestamptz;
  v_snapshot_id uuid;
begin
  -- "for share" makes a check that is still running and the button that turns
  -- the project in wait for each other. A copy saved after turning in would
  -- never get a date to be deleted on.
  select s.project_id, s.file_modified_at, s.last_success_at into v_project_id, v_modified_at, v_last_check
  from public.tracking_state s
  join public.projects p on p.id = s.project_id
  where s.linked_item_id = p_linked_item_id and p.status = 'active'
  for update of s for share of p;

  -- Unlinked or turned in while we were checking it, or already saved by another run.
  if v_project_id is null or v_modified_at is distinct from p_expected_modified_at then
    return false;
  end if;

  update public.linked_items set title = p_title where id = p_linked_item_id;

  if p_content_gz is not null then
    insert into public.snapshots
      (project_id, linked_item_id, taken_at, previous_check_at, content_gz, content_sha256, revision_ref)
    values
      (v_project_id, p_linked_item_id, p_checked_at, v_last_check, p_content_gz, p_content_sha256, p_revision_ref)
    returning id into v_snapshot_id;
  end if;

  insert into public.activity_events
    (project_id, linked_item_id, snapshot_id, user_id, external_editor_email, type, occurred_at, size_of_change)
  select v_project_id, p_linked_item_id, v_snapshot_id, e.user_id, e.email, e.type, e.occurred_at, e.size
  from jsonb_to_recordset(p_events)
    as e(user_id uuid, email text, type text, occurred_at timestamptz, size integer);

  update public.tracking_gaps set gap_to = p_checked_at
  where linked_item_id = p_linked_item_id and gap_to is null;

  -- No failure was recorded, but the job itself wasn't running for a while.
  if not found and p_paused_from is not null then
    insert into public.tracking_gaps (project_id, linked_item_id, gap_from, gap_to, reason)
    values (v_project_id, p_linked_item_id, p_paused_from, p_checked_at, 'checks_paused');
  end if;

  update public.tracking_state
  set last_success_at = p_checked_at,
      file_modified_at = p_file_modified_at,
      content_sha256 = p_content_sha256
  where linked_item_id = p_linked_item_id;

  return true;
end;
$$;

-- =====================================================================
-- Once a project is turned in, its group can't change it any more
-- =====================================================================

create function public.can_work_on_project(p_project_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_project_member(p_project_id)
     and exists (select 1 from public.projects where id = p_project_id and status = 'active');
$$;

revoke execute on function public.can_work_on_project(uuid) from public, anon;
grant execute on function public.can_work_on_project(uuid) to authenticated;

alter policy "Members add tasks" on public.tasks
  with check (public.can_work_on_project(project_id));
alter policy "Members edit tasks" on public.tasks
  using (public.can_work_on_project(project_id))
  with check (public.can_work_on_project(project_id));
alter policy "Members delete tasks" on public.tasks
  using (public.can_work_on_project(project_id));

alter policy "Add own excused day" on public.excused_days
  with check (user_id = (select auth.uid()) and confirmed_by is null and public.can_work_on_project(project_id));
alter policy "Remove own unconfirmed excused day" on public.excused_days
  using (user_id = (select auth.uid()) and confirmed_by is null and public.can_work_on_project(project_id));

alter policy "Members tag teammates" on public.together_tags
  with check (tagged_by = (select auth.uid()) and confirmed_at is null and public.can_work_on_project(project_id));
alter policy "Tagged teammate confirms" on public.together_tags
  using (tagged_user_id = (select auth.uid()) and public.can_work_on_project(project_id));

alter policy "Members send messages" on public.messages
  with check (sender_id = (select auth.uid()) and public.can_work_on_project(project_id));
alter policy "Members post own check-ins" on public.checkins
  with check (user_id = (select auth.uid()) and public.can_work_on_project(project_id));

alter policy "Creator invites by email" on public.members
  with check (
    user_id is null
    and invited_email is not null
    and public.is_project_creator(project_id)
    and public.can_work_on_project(project_id)
  );

alter policy "Creator or teacher edits project" on public.projects
  using (status = 'active' and (public.is_project_creator(id) or public.is_project_teacher(id)));

-- The browser may change these four columns. How the work is scored, whose
-- project it is and whether it has been turned in are the server's business,
-- which also makes the old trigger for those columns unnecessary.
revoke update on public.projects from anon, authenticated;
grant update (name, class_name, due_date, invite_code) on public.projects to authenticated;
drop trigger projects_guard_update on public.projects;
drop function public.guard_project_update();

-- Agreeing goes through functions that skip the policies above.
create or replace function public.agree_to_task(p_task_id uuid, p_seen_version integer) returns uuid[]
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_task public.tasks;
  v_agreed uuid[];
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  select * into v_task from public.tasks where id = p_task_id for update;

  if v_task.id is null or not public.can_work_on_project(v_task.project_id) then
    raise exception 'Task not found' using errcode = 'P0002';
  end if;

  if v_task.agreement_version is distinct from p_seen_version then
    raise exception 'The task changed since it was shown' using errcode = 'GS409';
  end if;

  update public.tasks
  set agreed_by = case when v_user = any (agreed_by) then agreed_by else array_append(agreed_by, v_user) end
  where id = p_task_id
  returning agreed_by into v_agreed;

  return v_agreed;
end;
$$;

create or replace function public.withdraw_task_agreement(p_task_id uuid) returns uuid[]
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_project_id uuid;
  v_agreed uuid[];
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  select project_id into v_project_id from public.tasks where id = p_task_id;

  if v_project_id is null or not public.can_work_on_project(v_project_id) then
    raise exception 'Task not found' using errcode = 'P0002';
  end if;

  update public.tasks
  set agreed_by = array_remove(agreed_by, v_user)
  where id = p_task_id
  returning agreed_by into v_agreed;

  return v_agreed;
end;
$$;

-- Leaving a project that is turned in changes nothing about its tasks.
create or replace function public.record_member_removal() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := (select auth.uid());
begin
  -- The whole project is being deleted: nothing left to record.
  if old.user_id is null or not exists (select 1 from public.projects where id = old.project_id) then
    return old;
  end if;

  if v_actor is not null and v_actor <> old.user_id then
    insert into public.project_removals (project_id, user_id, removed_by)
    values (old.project_id, old.user_id, v_actor)
    on conflict (project_id, user_id) do update
      set removed_by = excluded.removed_by, removed_at = now();
  end if;

  update public.tasks set owner_id = null
  where project_id = old.project_id and owner_id = old.user_id and status <> 'done'
    and exists (select 1 from public.projects where id = old.project_id and status = 'active');

  return old;
end;
$$;

-- =====================================================================
-- Rating teammates
-- =====================================================================

-- Saving goes through one function, so half a rating can't exist.
revoke insert, update, delete on public.peer_ratings from anon, authenticated;
drop policy "Raters rate teammates" on public.peer_ratings;
drop policy "Raters change own ratings" on public.peer_ratings;

-- p_points looks like {"<teammate's id>": 40, "<teammate's id>": 60}.
create function public.save_my_ratings(p_project_id uuid, p_points jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_teammates uuid[];
begin
  if v_user is null or not public.can_work_on_project(p_project_id) then
    raise exception 'Not a member of an open project' using errcode = '42501';
  end if;

  if not (select peer_rating_enabled from public.projects where id = p_project_id) then
    raise exception 'Rating is switched off for this project' using errcode = '42501';
  end if;

  select array_agg(user_id order by user_id) into v_teammates
  from public.members
  where project_id = p_project_id and user_id <> v_user and joined_at is not null;

  -- With 2 people, each could only give the other all 100 points.
  if coalesce(cardinality(v_teammates), 0) < 2 then
    raise exception 'Rating needs a group of 3 or more' using errcode = '42501';
  end if;

  -- Someone joined or left after the form was opened.
  if (select array_agg(key::uuid order by key::uuid) from jsonb_object_keys(p_points) as key) is distinct from v_teammates then
    raise exception 'The group changed since the form was opened' using errcode = 'GS409';
  end if;

  if (select sum(value::integer) from jsonb_each_text(p_points)) <> 100 then
    raise exception 'The points must add up to 100' using errcode = '23514';
  end if;

  delete from public.peer_ratings where project_id = p_project_id and rater_id = v_user;
  insert into public.peer_ratings (project_id, rater_id, ratee_id, points)
  select p_project_id, v_user, key::uuid, value::integer from jsonb_each_text(p_points);
end;
$$;

revoke execute on function public.save_my_ratings(uuid, jsonb) from public, anon;
grant execute on function public.save_my_ratings(uuid, jsonb) to authenticated;

-- =====================================================================
-- "This looks right", or a comment that says why not
-- =====================================================================

create table public.report_confirmations (
  project_id   uuid not null references public.projects (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  -- Everyone's share as it was on the screen, so a later change can be noticed.
  shares       jsonb not null,
  confirmed_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

alter table public.report_confirmations enable row level security;
-- Written by the server, which knows what was on the screen.
revoke insert, update, delete on public.report_confirmations from anon, authenticated;

-- Someone who left the group still gets their own answers in their download.
create policy "Members and teacher see confirmations"
  on public.report_confirmations for select to authenticated
  using (user_id = (select auth.uid()) or public.can_view_project(project_id));

alter policy "Members and teacher see report comments" on public.report_comments
  using (user_id = (select auth.uid()) or public.can_view_project(project_id));

alter policy "Members post own report comments" on public.report_comments
  with check (user_id = (select auth.uid()) and public.can_work_on_project(project_id));

create policy "Take back own report comment"
  on public.report_comments for delete to authenticated
  using (user_id = (select auth.uid()) and public.can_work_on_project(project_id));

-- =====================================================================
-- The report of an open project
-- =====================================================================

-- The last report that was worked out. It holds the group's text and
-- everyone's private parts, so there are no policies: only the server reads it
-- and decides who sees which part.
create table public.reports (
  project_id  uuid primary key references public.projects (id) on delete cascade,
  -- What the report was made from. A different fingerprint means it is old.
  fingerprint text not null,
  report      jsonb not null,
  made_at     timestamptz not null default now()
);

alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;

-- One short text that changes when anything the report is made from changes.
-- It saves reading every copy of every file each time someone opens the page.
create function public.project_fingerprint(p_project_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select md5(concat_ws('|',
    (select concat_ws(',', due_date, scoring_weights, peer_rating_enabled) from public.projects where id = p_project_id),
    (select string_agg(concat_ws(',', user_id, joined_at), ';' order by created_at, id)
       from public.members where project_id = p_project_id),
    (select string_agg(concat_ws(',', id, size, owner_id, status, due_date, completed_at, agreed_by), ';' order by id)
       from public.tasks where project_id = p_project_id),
    (select string_agg(concat_ws(',', id, title), ';' order by id)
       from public.linked_items where project_id = p_project_id),
    (select concat_ws(',', count(*), max(taken_at)) from public.snapshots where project_id = p_project_id),
    (select concat_ws(',', count(*), count(user_id), max(occurred_at)) from public.activity_events where project_id = p_project_id),
    (select concat_ws(',', count(*), count(gap_to), max(gap_from)) from public.tracking_gaps where project_id = p_project_id),
    (select string_agg(concat_ws(',', rater_id, ratee_id, points), ';' order by rater_id, ratee_id)
       from public.peer_ratings where project_id = p_project_id),
    (select string_agg(concat_ws(',', user_id, day), ';' order by user_id, day)
       from public.excused_days where project_id = p_project_id and confirmed_by is not null),
    (select count(*) from public.checkins where project_id = p_project_id),
    (select count(*) from public.messages where project_id = p_project_id and task_id is not null),
    (select string_agg(concat_ws(',', id, status), ';' order by id) from public.nudges where project_id = p_project_id)
  ));
$$;

revoke execute on function public.project_fingerprint(uuid) from public, anon, authenticated;
grant execute on function public.project_fingerprint(uuid) to service_role;

-- Both were made for storing the report in pieces. It is kept as one document
-- now, and nothing was ever written to them.
drop table public.attributions;
drop table public.flags;

-- =====================================================================
-- Turning in
-- =====================================================================

alter table public.submissions
  add column submitted_by  uuid references public.profiles (id) on delete set null,
  -- Whoever signs in with this address also sees the parts only a teacher may see.
  add column teacher_email text check (char_length(teacher_email) <= 254),
  -- Set while the group has taken the project back to change something.
  add column taken_back_at timestamptz;

create index submissions_submitted_by_idx on public.submissions (submitted_by);

-- The frozen report has everyone's private parts in it, so the group reads the
-- rest of the row and gets the report through the site.
revoke all on public.submissions from anon, authenticated;
grant select (id, project_id, frozen_files, teacher_link_token, submitted_at, submitted_by, teacher_email, taken_back_at)
  on public.submissions to authenticated;

-- The PDFs of a finished project belong to the project. They must not disappear
-- when the person who pressed the button deletes their account.
alter table public.stored_files alter column user_id drop not null;
alter table public.stored_files add constraint stored_files_known_owner
  check (user_id is not null or project_id is not null);

create function public.submit_project(
  p_project_id    uuid,
  p_user_id       uuid,
  p_report        jsonb,
  p_files         jsonb,
  p_teacher_email text,
  p_new_token     text
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- Of two people pressing the button at once, the second one stops here.
  update public.projects set status = 'submitted' where id = p_project_id and status = 'active';
  if not found then
    raise exception 'This project is not open' using errcode = 'GS410';
  end if;

  -- Turned in before and taken back: the teacher's link stays the same.
  insert into public.submissions
    (project_id, report, frozen_files, submitted_by, teacher_email, teacher_link_token)
  values
    (p_project_id, p_report, p_files, p_user_id, p_teacher_email, p_new_token)
  on conflict (project_id) do update
    set report = excluded.report,
        frozen_files = excluded.frozen_files,
        submitted_by = excluded.submitted_by,
        teacher_email = excluded.teacher_email,
        submitted_at = now(),
        taken_back_at = null;

  update public.snapshots set delete_after = now() + interval '30 days' where project_id = p_project_id;
  delete from public.reports where project_id = p_project_id;

  insert into public.audit_log (project_id, actor_id, action) values (p_project_id, p_user_id, 'project_submitted');
end;
$$;

-- Possible for as long as the saved copies exist. The caller checks who asks.
create function public.take_back_project(p_project_id uuid, p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.submissions
  set taken_back_at = now(), report = '{}', frozen_files = '[]'
  where project_id = p_project_id and taken_back_at is null and submitted_at > now() - interval '30 days';
  if not found then
    raise exception 'It is too late to take this back' using errcode = 'GS410';
  end if;

  update public.projects set status = 'active' where id = p_project_id;
  update public.snapshots set delete_after = null where project_id = p_project_id;

  -- Whoever left in the meantime kept their unfinished tasks. Now someone has to do them.
  update public.tasks set owner_id = null
  where project_id = p_project_id and status <> 'done'
    and owner_id not in (select user_id from public.members
                         where project_id = p_project_id and user_id is not null and joined_at is not null);

  insert into public.audit_log (project_id, actor_id, action) values (p_project_id, p_user_id, 'project_taken_back');
end;
$$;

-- 30 days after turning in, the saved copies go, and so do the email addresses
-- of people outside the group who edited a file.
create function public.delete_expired_copies() returns void
language sql security definer set search_path = '' as $$
  update public.activity_events set external_editor_email = null
  where external_editor_email is not null
    and project_id in (select project_id from public.snapshots where delete_after < now());

  delete from public.snapshots where delete_after < now();
$$;

revoke execute on function
  public.submit_project(uuid, uuid, jsonb, jsonb, text, text),
  public.take_back_project(uuid, uuid),
  public.delete_expired_copies()
from public, anon, authenticated;

grant execute on function
  public.submit_project(uuid, uuid, jsonb, jsonb, text, text),
  public.take_back_project(uuid, uuid),
  public.delete_expired_copies()
to service_role;

-- =====================================================================
-- Developer mode
-- =====================================================================
-- Every login gets its own made-up project, which is deleted after a day. Demo
-- accounts and real ones can never end up in the same project.

alter table public.profiles add column is_demo boolean not null default false;
alter table public.projects add column is_demo boolean not null default false;
grant select (is_demo) on public.profiles to authenticated;

-- The only accounts that may exist without Google. Written by the server.
create table public.demo_accounts (
  email text primary key
);

create table public.demo_tries (
  id       bigint generated always as identity primary key,
  tried_at timestamptz not null default now()
);

create index demo_tries_tried_at_idx on public.demo_tries (tried_at);

alter table public.demo_accounts enable row level security;
alter table public.demo_tries enable row level security;
revoke all on public.demo_accounts, public.demo_tries from anon, authenticated;

-- Supabase lets anyone make an account with an email and a password by asking
-- it directly, which would get around Google's list of testers.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_is_demo boolean := exists (select 1 from public.demo_accounts where email = new.email);
begin
  if not v_is_demo and new.raw_app_meta_data ->> 'provider' in ('email', 'phone') then
    raise exception 'Accounts are made by signing in with Google' using errcode = '42501';
  end if;

  insert into public.profiles (id, name, school_email, is_demo)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(coalesce(new.email, ''), '@', 1)
    ),
    coalesce(new.email, ''),
    v_is_demo
  );
  return new;
end;
$$;

create or replace function public.create_project(
  p_name text,
  p_class_name text default null,
  p_due_date date default null
) returns public.projects
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_project public.projects;
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  insert into public.projects (name, class_name, due_date, created_by, is_demo)
  values (p_name, p_class_name, p_due_date, v_user, (select is_demo from public.profiles where id = v_user))
  returning * into v_project;

  insert into public.members (project_id, user_id, role, joined_at)
  values (v_project.id, v_user, 'creator', now());

  return v_project;
end;
$$;

create or replace function public.join_project(p_invite_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_email text;
  v_is_demo boolean;
  v_project_id uuid;
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  select school_email, is_demo into v_email, v_is_demo from public.profiles where id = v_user;

  select id into v_project_id
  from public.projects
  where invite_code = upper(trim(p_invite_code)) and status = 'active' and is_demo = v_is_demo;

  if v_project_id is null then
    raise exception 'Invite code not found' using errcode = 'P0002';
  end if;

  -- Already a member: nothing to do.
  if exists (select 1 from public.members where project_id = v_project_id and user_id = v_user) then
    return v_project_id;
  end if;

  if exists (select 1 from public.project_removals where project_id = v_project_id and user_id = v_user) then
    -- Own code so the app can tell this apart from "not signed in" (42501).
    raise exception 'Removed from this project' using errcode = 'GS403';
  end if;

  update public.members
  set user_id = v_user, joined_at = now()
  where project_id = v_project_id
    and user_id is null
    and lower(invited_email) = lower(v_email);

  if not found then
    insert into public.members (project_id, user_id, joined_at)
    values (v_project_id, v_user, now());
  end if;

  return v_project_id;
end;
$$;

-- As before, but the files of a demo project don't exist at Google.
create or replace function public.claim_snapshot_items(p_limit integer, p_min_age_seconds integer)
returns table (
  linked_item_id   uuid,
  project_id       uuid,
  external_id      text,
  linked_by        uuid,
  last_success_at  timestamptz,
  file_modified_at timestamptz,
  content_sha256   text
)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  insert into public.tracking_state (linked_item_id, project_id)
  select l.id, l.project_id
  from public.linked_items l
  join public.projects p on p.id = l.project_id
  where l.provider = 'google' and p.status = 'active' and not p.is_demo
  on conflict do nothing;

  return query
  with due as (
    select s.linked_item_id as id
    from public.tracking_state s
    join public.projects p on p.id = s.project_id
    where p.status = 'active' and not p.is_demo
      and (s.last_attempt_at is null
           or s.last_attempt_at <= now() - make_interval(secs => p_min_age_seconds))
    order by s.last_attempt_at nulls first
    limit p_limit
    for update of s skip locked
  )
  update public.tracking_state s
  set last_attempt_at = now()
  from due, public.linked_items l
  where s.linked_item_id = due.id and l.id = due.id
  returning s.linked_item_id, s.project_id, l.external_id,
            (select m.user_id from public.members m
             where m.project_id = l.project_id and m.user_id = l.linked_by and m.joined_at is not null),
            s.last_success_at, s.file_modified_at, s.content_sha256;
end;
$$;

-- Writes down one more try and returns how many there were in the last 15
-- minutes. No IP addresses: the limit is for everyone together.
create function public.count_demo_try() returns integer
language sql security definer set search_path = '' as $$
  delete from public.demo_tries where tried_at < now() - interval '15 minutes';
  insert into public.demo_tries default values;
  select count(*)::integer from public.demo_tries;
$$;

revoke execute on function public.count_demo_try() from public, anon, authenticated;
grant execute on function public.count_demo_try() to service_role;

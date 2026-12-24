-- Fixes from the Dec 23 review of tasks 1 to 16.
-- Checked by supabase/tests/review_fixes.test.sql.

-- =====================================================================
-- Tasks
-- =====================================================================

-- Goes up each time something people agreed to changes, so an "I agree" click
-- can be matched to what was on the screen.
alter table public.tasks add column agreement_version integer not null default 1;

create or replace function public.guard_task_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := (select auth.uid());
  v_is_teacher boolean := v_actor is not null and public.is_project_teacher(new.project_id);
begin
  -- Only when the owner is being set: a member who left must not block other edits.
  if new.owner_id is not null
     and (tg_op = 'INSERT' or new.owner_id is distinct from old.owner_id)
     and not exists (
       select 1 from public.members
       where project_id = new.project_id and user_id = new.owner_id and joined_at is not null
     )
  then
    raise exception 'Task owner must be a member of the project' using errcode = '23514';
  end if;

  if v_actor is not null
     and new.size_source <> 'group_agreed'
     and (tg_op = 'INSERT' or new.size_source is distinct from old.size_source)
     and not v_is_teacher
  then
    raise exception 'Only the teacher can set this size source' using errcode = '42501';
  end if;

  if tg_op = 'UPDATE' and v_actor is not null and not v_is_teacher then
    if old.size_source in ('rubric', 'teacher')
       and (new.size is distinct from old.size or new.size_source is distinct from old.size_source)
    then
      raise exception 'The teacher set this size' using errcode = 'GS405';
    end if;

    -- The group may overrule a suggested size, but it is then the group's size.
    if old.size_source = 'ai' and new.size is distinct from old.size then
      new.size_source := 'group_agreed';
    end if;

    -- Finished work counts toward the score, so teammates can't rewrite it.
    if old.status = 'done'
       and (new.status      is distinct from old.status
         or new.title       is distinct from old.title
         or new.description is distinct from old.description
         or new.size        is distinct from old.size
         or new.owner_id    is distinct from old.owner_id
         or new.due_date    is distinct from old.due_date)
       and not public.can_change_finished_task(old.project_id, old.owner_id)
    then
      raise exception 'Only the owner or project creator can change a finished task' using errcode = 'GS423';
    end if;
  end if;

  if tg_op = 'INSERT' then
    new.agreed_by := case when v_actor is null then '{}'::uuid[] else array[v_actor] end;
  elsif new.title       is distinct from old.title
     or new.description is distinct from old.description
     or new.size        is distinct from old.size
     or new.owner_id    is distinct from old.owner_id
  then
    new.agreed_by := case when v_actor is null then '{}'::uuid[] else array[v_actor] end;
    new.agreement_version := old.agreement_version + 1;
  end if;

  if new.status = 'done' and (tg_op = 'INSERT' or old.status <> 'done') then
    new.completed_at := now();
  elsif new.status <> 'done' then
    new.completed_at := null;
  end if;

  return new;
end;
$$;

-- A finished task with no owner can be fixed by anyone in the group.
create function public.can_change_finished_task(p_project_id uuid, p_owner_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_owner_id is null
      or p_owner_id = (select auth.uid())
      or public.is_project_creator(p_project_id);
$$;

create function public.guard_task_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'done'
     and (select auth.uid()) is not null
     and not public.can_change_finished_task(old.project_id, old.owner_id)
     -- When the whole project is being deleted its row is already gone.
     and exists (select 1 from public.projects where id = old.project_id)
  then
    raise exception 'Only the owner or project creator can delete a finished task' using errcode = 'GS423';
  end if;
  return old;
end;
$$;

create trigger tasks_guard_delete
  before delete on public.tasks
  for each row execute function public.guard_task_delete();

-- Reassigning, reopening and deleting tasks changes who gets credit, so it is
-- written down (SPEC section 12, audit_log).
create function public.log_task_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_action text;
  v_details jsonb := jsonb_build_object('task_id', old.id, 'title', old.title);
begin
  if tg_op = 'DELETE' then
    v_action := 'task_deleted';
    v_details := v_details || jsonb_build_object('status', old.status, 'owner_id', old.owner_id);
  elsif old.status = 'done' and new.status <> 'done' then
    v_action := 'task_reopened';
    v_details := v_details || jsonb_build_object('owner_id', old.owner_id, 'was_completed_at', old.completed_at);
  elsif new.owner_id is distinct from old.owner_id then
    v_action := 'task_reassigned';
    v_details := v_details || jsonb_build_object('from', old.owner_id, 'to', new.owner_id);
  end if;

  if v_action is not null and exists (select 1 from public.projects where id = old.project_id) then
    insert into public.audit_log (project_id, actor_id, action, details)
    values (old.project_id, (select auth.uid()), v_action, v_details);
  end if;
  return null;
end;
$$;

create trigger tasks_log_change
  after update or delete on public.tasks
  for each row execute function public.log_task_change();

-- Agreeing now says which version was on the screen.
drop function public.agree_to_task(uuid);

create function public.agree_to_task(p_task_id uuid, p_seen_version integer) returns uuid[]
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

  if v_task.id is null or not public.is_project_member(v_task.project_id) then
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

revoke execute on function
  public.can_change_finished_task(uuid, uuid),
  public.guard_task_delete(),
  public.log_task_change(),
  public.agree_to_task(uuid, integer)
from public, anon, authenticated;

grant execute on function public.agree_to_task(uuid, integer) to authenticated;

-- =====================================================================
-- Leaving, removing and deleting
-- =====================================================================

-- When a member leaves or is removed, their unfinished tasks go back to
-- "nobody yet". Finished ones keep their owner, because that work happened.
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
  where project_id = old.project_id and owner_id = old.user_id and status <> 'done';

  return old;
end;
$$;

-- Deleting an account empties user_id. Someone who joined by code has no
-- invited_email either, which the old check refused.
alter table public.members drop constraint members_check;
alter table public.members add constraint members_known_person
  check (user_id is not null or invited_email is not null or joined_at is not null);

-- A deleted account leaves an anonymous "former member" row, without the email.
create function public.forget_deleted_member() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.user_id is not null and new.user_id is null then
    new.invited_email := null;
    new.joined_at := coalesce(new.joined_at, now());
  end if;
  return new;
end;
$$;

revoke execute on function public.forget_deleted_member() from public, anon, authenticated;

create trigger members_forget_deleted
  before update of user_id on public.members
  for each row execute function public.forget_deleted_member();

-- =====================================================================
-- Emails are never shared between students (SPEC section 7)
-- =====================================================================

revoke select on public.profiles from anon, authenticated;
grant select (id, name, role, created_at) on public.profiles to authenticated;

revoke select on public.members from anon, authenticated;
grant select (id, project_id, user_id, role, joined_at, google_connected_at, created_at)
  on public.members to authenticated;

-- An invite can't arrive already joined or as a creator.
revoke insert on public.members from authenticated;
grant insert (project_id, invited_email) on public.members to authenticated;

-- "Dave@..." and "dave@..." are the same person.
create unique index members_invited_email_idx on public.members (project_id, lower(invited_email));

-- =====================================================================
-- Times are set by the database, not by the person posting
-- =====================================================================

revoke insert on public.messages, public.checkins, public.report_comments, public.peer_ratings, public.excused_days
  from authenticated;

grant insert (project_id, task_id, sender_id, body) on public.messages to authenticated;
grant insert (project_id, user_id, did, blockers) on public.checkins to authenticated;
grant insert (project_id, user_id, body) on public.report_comments to authenticated;
grant insert (project_id, rater_id, ratee_id, points) on public.peer_ratings to authenticated;
grant insert (project_id, user_id, day, reason) on public.excused_days to authenticated;

-- =====================================================================
-- Scoring weights
-- =====================================================================

create function public.valid_scoring_weights(p_weights jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(
    (select count(*) = 5
        and bool_and(key in ('content', 'tasks', 'peer', 'activity', 'communication'))
        and bool_and(value::numeric >= 0)
        and sum(value::numeric) = 100
     from jsonb_each_text(p_weights)),
    false
  );
$$;

alter table public.projects add constraint projects_scoring_weights_check
  check (public.valid_scoring_weights(scoring_weights));

-- =====================================================================
-- Snapshots
-- =====================================================================

-- Which saved copy each edit belongs to: the scoring needs (text, editors) pairs.
alter table public.activity_events
  add column snapshot_id uuid references public.snapshots (id) on delete set null;

create index activity_events_snapshot_id_idx on public.activity_events (snapshot_id);

-- As before, but never uses the Google access of someone who left the project.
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
  where l.provider = 'google' and p.status = 'active'
  on conflict do nothing;

  return query
  with due as (
    select s.linked_item_id as id
    from public.tracking_state s
    join public.projects p on p.id = s.project_id
    where p.status = 'active'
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

drop function public.record_snapshot_check(uuid, timestamptz, timestamptz, text, text, bytea, text, jsonb, timestamptz);

-- Returns false, saving nothing, when another check of the same file finished
-- first. p_expected_modified_at is the file_modified_at this check started from.
create function public.record_snapshot_check(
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
  v_snapshot_id uuid;
begin
  select project_id, file_modified_at into v_project_id, v_modified_at
  from public.tracking_state
  where linked_item_id = p_linked_item_id
  for update;

  -- Unlinked while we were checking it, or already saved by another run.
  if v_project_id is null or v_modified_at is distinct from p_expected_modified_at then
    return false;
  end if;

  update public.linked_items set title = p_title where id = p_linked_item_id;

  if p_content_gz is not null then
    insert into public.snapshots
      (project_id, linked_item_id, taken_at, content_gz, content_sha256, revision_ref)
    values
      (v_project_id, p_linked_item_id, p_checked_at, p_content_gz, p_content_sha256, p_revision_ref)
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

revoke execute on function
  public.record_snapshot_check(uuid, timestamptz, timestamptz, timestamptz, text, text, bytea, text, jsonb, timestamptz)
from public, anon, authenticated;

grant execute on function
  public.record_snapshot_check(uuid, timestamptz, timestamptz, timestamptz, text, text, bytea, text, jsonb, timestamptz)
to service_role;

-- =====================================================================
-- Feedback button
-- =====================================================================

-- Anyone signed in can send feedback. Nobody can read it through the site;
-- it is read in the Supabase dashboard.
create table public.feedback (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid default auth.uid() references public.profiles (id) on delete set null,
  page       text check (char_length(page) <= 200),
  body       text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index feedback_user_id_idx on public.feedback (user_id);

alter table public.feedback enable row level security;

revoke all on public.feedback from anon, authenticated;
grant insert (page, body) on public.feedback to authenticated;

create policy "Signed-in people send feedback"
  on public.feedback for insert to authenticated
  with check (user_id = (select auth.uid()));

-- Group chat, reminders, check-ins, uploads and the teacher's page.

-- Everything from here to "commit" counts together: if one line fails, nothing
-- of this file stays behind.
begin;

do $$
begin
  if to_regclass('public.uploads') is not null then
    raise exception 'This file is loaded already. There is nothing left to do.';
  end if;
end;
$$;

-- =====================================================================
-- Rights
-- =====================================================================
-- Supabase used to give every new table all rights, and stopped that in October
-- 2026. Written down here, they are the same in every database. Which rows
-- somebody gets is still decided by the policies of each table.

grant all on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;

grant select on
  public.activity_events, public.audit_log, public.checkins, public.classes, public.excused_days, public.linked_items,
  public.messages, public.nudges, public.peer_ratings, public.project_removals, public.projects, public.report_comments,
  public.report_confirmations, public.stored_files, public.suggested_deductions, public.tasks, public.together_tags,
  public.tracking_gaps, public.tracking_state
to authenticated;
grant insert on public.together_tags to authenticated;
grant delete on
  public.classes, public.excused_days, public.members, public.messages, public.project_removals, public.projects,
  public.report_comments, public.tasks, public.together_tags
to authenticated;

-- Nobody reads anything without signing in. Only the daily request that keeps
-- the free database awake asks for this column, and it gets no rows.
revoke all on all tables in schema public from anon;
grant select (id) on public.projects to anon;

-- =====================================================================
-- Chat
-- =====================================================================

-- What a group writes to each other stays in the group.
alter policy "Members and teacher see messages" on public.messages
  using (public.is_project_member(project_id));
alter policy "Members and teacher see messages" on public.messages rename to "Members see messages";
alter policy "Members and teacher see check-ins" on public.checkins
  using (public.is_project_member(project_id));
alter policy "Members and teacher see check-ins" on public.checkins rename to "Members see check-ins";
alter policy "Sender, recipient or teacher sees nudges" on public.nudges
  using (from_id = (select auth.uid()) or to_id = (select auth.uid()));
alter policy "Sender, recipient or teacher sees nudges" on public.nudges rename to "Sender and recipient see nudges";

-- A teacher sees how many tasks are done and on which days people worked. The
-- server works that out, so a teacher needs none of these rows.
alter policy "Members and teacher see tasks" on public.tasks
  using (public.is_project_member(project_id));
alter policy "Members and teacher see tasks" on public.tasks rename to "Members see tasks";
alter policy "Members and teacher see audit log" on public.audit_log
  using (actor_id = (select auth.uid()) or (project_id is not null and public.is_project_member(project_id)));
alter policy "Members and teacher see audit log" on public.audit_log rename to "Members see audit log";
alter policy "See own activity, teacher sees all" on public.activity_events
  using (user_id = (select auth.uid()));
alter policy "See own activity, teacher sees all" on public.activity_events rename to "See own activity";

-- A comment has to be about a task of the same project.
alter policy "Members send messages" on public.messages
  with check (
    sender_id = (select auth.uid())
    and public.can_work_on_project(project_id)
    and (
      task_id is null
      or exists (select 1 from public.tasks t where t.id = task_id and t.project_id = messages.project_id)
    )
  );

-- The browser gives a message its id. When it tries again after a bad
-- connection, the same message can't be saved twice.
grant insert (id) on public.messages to authenticated;

-- Nobody types 30 messages in a minute, but a script could send thousands.
create function public.limit_messages() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.messages
      where project_id = new.project_id and sender_id = auth.uid() and sent_at > now() - interval '1 minute') >= 30 then
    raise exception 'Too many messages' using errcode = 'GS429';
  end if;
  return new;
end;
$$;

revoke execute on function public.limit_messages() from public, anon, authenticated;

create trigger messages_limit
  before insert on public.messages
  for each row execute function public.limit_messages();

create policy "Members delete own messages"
  on public.messages for delete to authenticated
  using (sender_id = (select auth.uid()) and public.can_work_on_project(project_id));

-- Remembers that the caller has read a conversation up to this message. The
-- browser can't write seen_by itself, or it could say that someone else has.
create function public.mark_messages_seen(p_newest uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_newest public.messages;
begin
  select * into v_newest from public.messages where id = p_newest;

  if not found or not public.can_work_on_project(v_newest.project_id) then
    raise exception 'Message not found' using errcode = 'P0002';
  end if;

  update public.messages
  set seen_by = array_append(seen_by, auth.uid())
  where project_id = v_newest.project_id
    and task_id is not distinct from v_newest.task_id
    and sent_at <= v_newest.sent_at
    and sender_id is distinct from auth.uid()
    and not (auth.uid() = any (seen_by));
end;
$$;

revoke execute on function public.mark_messages_seen(uuid) from public, anon;
grant execute on function public.mark_messages_seen(uuid) to authenticated;

-- =====================================================================
-- Reminders and pings
-- =====================================================================
-- type 'notification' is an automatic reminder, 'urgent' is a ping from a
-- teammate. The server writes them, because the limits are checked there.

alter table public.nudges add column answered_at timestamptz;
create index nudges_task_id_idx on public.nudges (task_id);

-- Starting or finishing the task is an answer too.
create function public.answer_nudges_by_working() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.nudges
  set status = 'answered', answered_at = now()
  where task_id = new.id and to_id = auth.uid() and status = 'sent';
  return null;
end;
$$;

revoke execute on function public.answer_nudges_by_working() from public, anon, authenticated;

create trigger tasks_answer_nudges
  after update of status on public.tasks
  for each row
  when (new.status is distinct from old.status and new.status <> 'todo')
  execute function public.answer_nudges_by_working();

-- =====================================================================
-- Check-ins
-- =====================================================================

alter table public.checkins
  add constraint checkins_did_length check (char_length(did) between 1 and 1000),
  add constraint checkins_blockers_length check (char_length(blockers) between 1 and 1000);

-- =====================================================================
-- "We worked on this together"
-- =====================================================================
-- A tag is about one file on one day. section_ref holds the day, like 2027-02-21.

alter table public.together_tags
  add constraint together_tags_day check (section_ref ~ '^\d{4}-\d{2}-\d{2}$' and section_ref::date >= '2000-01-01'),
  add constraint together_tags_two_people check (tagged_by <> tagged_user_id),
  add constraint together_tags_once unique (linked_item_id, section_ref, tagged_by, tagged_user_id);

alter policy "Members tag teammates" on public.together_tags
  with check (
    tagged_by = (select auth.uid())
    and confirmed_at is null
    and public.can_work_on_project(project_id)
    and exists (select 1 from public.linked_items l
                where l.id = linked_item_id and l.project_id = together_tags.project_id)
    and exists (select 1 from public.members m
                where m.project_id = together_tags.project_id and m.user_id = tagged_user_id and m.joined_at is not null)
  );

-- Both can take it back: the one who said it, and the one it is about.
create policy "Either person removes a tag"
  on public.together_tags for delete to authenticated
  using ((select auth.uid()) in (tagged_by, tagged_user_id) and public.can_work_on_project(project_id));

-- =====================================================================
-- Work that isn't in a Google file: photos, scans and PDFs
-- =====================================================================

create table public.uploads (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references public.projects (id) on delete cascade,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  stored_file_id uuid not null unique references public.stored_files (id) on delete cascade,
  title          text not null check (char_length(title) between 1 and 120),
  about          text not null check (char_length(about) between 1 and 500),
  mime_type      text not null,
  created_at     timestamptz not null default now()
);

create index uploads_project_id_idx on public.uploads (project_id);

alter table public.uploads enable row level security;
-- Written by the server, together with the file itself.
revoke all on public.uploads from anon, authenticated;
grant select on public.uploads to authenticated;
grant all on public.uploads to service_role;

create policy "Members and teacher see uploads"
  on public.uploads for select to authenticated
  using (user_id = (select auth.uid()) or public.can_view_project(project_id));

-- As before, and now uploads stop while a project can still be turned in.
create or replace function public.reserve_stored_file(
  p_user_id     uuid,
  p_project_id  uuid,
  p_provider    public.storage_provider,
  p_object_key  text,
  p_size_bytes  bigint,
  p_quota_bytes bigint
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_used bigint;
  v_id uuid;
begin
  -- One upload per user at a time gets past this line.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  select coalesce(sum(size_bytes), 0) into v_used
  from public.stored_files
  where user_id = p_user_id;

  if v_used + p_size_bytes > p_quota_bytes then
    return null;
  end if;

  -- Supabase's free plan holds 1 GB for everyone together. The last 200 MB are
  -- for the PDFs of projects that are turned in, which belong to no user.
  if p_user_id is not null
     and p_size_bytes + (select coalesce(sum(size_bytes), 0) from public.stored_files) > 800 * 1024 * 1024 then
    return null;
  end if;

  insert into public.stored_files (project_id, user_id, provider, object_key, size_bytes)
  values (p_project_id, p_user_id, p_provider, p_object_key, p_size_bytes)
  returning id into v_id;

  return v_id;
end;
$$;

-- =====================================================================
-- Classes
-- =====================================================================
-- A teacher makes a class and gives its code to the groups. Only the person who
-- started a project can add it to a class.

alter table public.classes add column code text not null unique default public.new_invite_code();
alter table public.classes add constraint classes_weights_check
  check (not scoring_settings ? 'weights' or public.valid_scoring_weights(scoring_settings -> 'weights'));
grant execute on function public.valid_scoring_weights(jsonb) to authenticated, service_role;

-- The code and the teacher of a class stay the same.
revoke insert, update on public.classes from authenticated;
grant update (name, scoring_settings) on public.classes to authenticated;

create function public.rename_class_in_projects() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.projects set class_name = new.name where class_id = new.id;
  return null;
end;
$$;

revoke execute on function public.rename_class_in_projects() from public, anon, authenticated;

create trigger classes_renamed
  after update of name on public.classes
  for each row when (new.name is distinct from old.name)
  execute function public.rename_class_in_projects();

create function public.create_class(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and not is_demo) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  insert into public.classes (teacher_id, name) values (auth.uid(), p_name) returning id into v_id;
  return v_id;
end;
$$;

-- The class decides how the project is scored from then on.
create function public.join_class(p_project_id uuid, p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_class public.classes;
begin
  if not public.is_project_creator(p_project_id) or not public.can_work_on_project(p_project_id)
     or exists (select 1 from public.projects where id = p_project_id and is_demo) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  select * into v_class from public.classes where code = upper(trim(p_code));
  if not found then
    raise exception 'Class not found' using errcode = 'P0002';
  end if;

  -- A teacher sees private ratings, so nobody can be the teacher of their own group.
  if exists (select 1 from public.members where project_id = p_project_id and user_id = v_class.teacher_id) then
    raise exception 'Own class' using errcode = 'GS410';
  end if;

  update public.projects
  set class_id = v_class.id,
      class_name = v_class.name,
      scoring_weights = coalesce(v_class.scoring_settings -> 'weights', scoring_weights)
  where id = p_project_id;

  insert into public.audit_log (project_id, actor_id, action, details)
  values (p_project_id, auth.uid(), 'class_joined', jsonb_build_object('title', v_class.name));
end;
$$;

-- For the person who started the project, and for the teacher. A project that
-- is turned in stays in its class.
create function public.leave_class(p_project_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_by_teacher boolean := public.is_project_teacher(p_project_id);
begin
  if not (public.is_project_creator(p_project_id) or v_by_teacher)
     or not exists (select 1 from public.projects where id = p_project_id and status = 'active') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  update public.projects set class_id = null, scoring_weights = default
  where id = p_project_id and class_id is not null;

  if found then
    insert into public.audit_log (project_id, actor_id, action, details)
    values (p_project_id, auth.uid(), 'class_left', jsonb_build_object('by_teacher', v_by_teacher));
  end if;
end;
$$;

-- Deleting a class, or the account of its teacher, takes all its projects out.
create function public.empty_class() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (project_id, action, details)
  select id, 'class_left', '{"by_teacher": true}' from public.projects where class_id = old.id;

  update public.projects set class_id = null, scoring_weights = default where class_id = old.id;
  return old;
end;
$$;

revoke execute on function public.empty_class() from public, anon, authenticated;

create trigger classes_deleted
  before delete on public.classes
  for each row execute function public.empty_class();

revoke execute on function public.create_class(text), public.join_class(uuid, text), public.leave_class(uuid)
  from public, anon;
grant execute on function public.create_class(text), public.join_class(uuid, text), public.leave_class(uuid)
  to authenticated;

create function public.keep_teacher_out_of_group() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.projects p join public.classes c on c.id = p.class_id
             where p.id = new.project_id and c.teacher_id = new.user_id) then
    raise exception 'Own class' using errcode = 'GS410';
  end if;
  return new;
end;
$$;

revoke execute on function public.keep_teacher_out_of_group() from public, anon, authenticated;

create trigger members_not_the_teacher
  before insert or update of user_id on public.members
  for each row when (new.user_id is not null)
  execute function public.keep_teacher_out_of_group();

-- As before, and now students can see the name of their teacher.
create or replace function public.shares_project_with(p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.members mine
    join public.members theirs on theirs.project_id = mine.project_id
    where mine.user_id = (select auth.uid())
      and mine.joined_at is not null
      and theirs.user_id = p_user_id
  )
  or exists (
    select 1
    from public.members m
    join public.projects p on p.id = m.project_id
    join public.classes c on c.id = p.class_id
    where (m.user_id = p_user_id and c.teacher_id = (select auth.uid()))
       or (m.user_id = (select auth.uid()) and m.joined_at is not null and c.teacher_id = p_user_id)
  );
$$;

create policy "Members see the class of their project"
  on public.classes for select to authenticated
  using (exists (select 1 from public.projects p where p.class_id = classes.id and public.is_project_member(p.id)));

-- One decision per person. Applying it is a note for the group and the teacher:
-- the site never changes a grade.
alter table public.suggested_deductions add constraint suggested_deductions_one_each unique (project_id, user_id);

-- =====================================================================
-- Moving the date of a late task
-- =====================================================================
-- A late task counts half. So when a date that is over moves, or a date moves to
-- a day that is over, the group agrees again and can read what the date was.

create function public.guard_late_date() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
begin
  -- The earlier one of the two dates. least() skips a date that is empty.
  if least(old.due_date, new.due_date) < (now() at time zone 'America/New_York')::date then
    new.agreed_by := case when v_actor is null then '{}'::uuid[] else array[v_actor] end;
    new.agreement_version := old.agreement_version + 1;

    insert into public.audit_log (project_id, actor_id, action, details)
    values (old.project_id, v_actor, 'task_date_moved',
            jsonb_build_object('task_id', old.id, 'title', old.title, 'from', old.due_date, 'to', new.due_date));
  end if;
  return new;
end;
$$;

revoke execute on function public.guard_late_date() from public, anon, authenticated;

create trigger tasks_guard_late_date
  before update of due_date on public.tasks
  for each row when (new.due_date is distinct from old.due_date)
  execute function public.guard_late_date();

-- =====================================================================
-- Dates and long texts
-- =====================================================================
-- With a date like "infinity", or a name as long as a book, the pages of a
-- project would stop opening. The forms check this too, but a script doesn't use
-- a form. Rows that are already there aren't checked ("not valid").

alter table public.projects
  add constraint projects_due_this_century check (due_date between '2000-01-01' and '2099-12-31') not valid,
  add constraint projects_class_name_length check (char_length(class_name) <= 120) not valid;
alter table public.tasks
  add constraint tasks_due_this_century check (due_date between '2000-01-01' and '2099-12-31') not valid,
  add constraint tasks_description_length check (char_length(description) <= 2000) not valid;
alter table public.excused_days
  add constraint excused_days_this_century check (day between '2000-01-01' and '2099-12-31') not valid,
  add constraint excused_days_reason_length check (char_length(reason) <= 200) not valid;
alter table public.profiles
  add constraint profiles_name_length check (char_length(name) <= 500) not valid;

-- =====================================================================
-- The report is made again when any of this changes
-- =====================================================================

create or replace function public.project_fingerprint(p_project_id uuid) returns text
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
    (select concat_ws(',', count(*), max(sent_at)) from public.messages where project_id = p_project_id and task_id is not null),
    (select string_agg(concat_ws(',', id, status), ';' order by id) from public.nudges where project_id = p_project_id),
    (select string_agg(id::text, ';' order by id)
       from public.together_tags where project_id = p_project_id and confirmed_at is not null)
  ));
$$;

commit;

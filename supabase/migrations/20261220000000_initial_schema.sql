-- GroupSplit initial schema (SPEC.md section 12).
--
-- Every table has row-level security (RLS) turned on. The browser talks to the
-- database as the signed-in user, so it can only reach rows the policies below
-- allow. Tables with no policies at all (Google tokens, raw snapshots) can only
-- be used by the server with the service-role key.

-- =====================================================================
-- Types
-- =====================================================================

create type public.user_role as enum ('student', 'teacher');
create type public.member_role as enum ('creator', 'member');
create type public.project_status as enum ('active', 'submitted', 'archived');
create type public.scoring_mode as enum (
  'automatic', 'balanced', 'final_product', 'effort_teamwork', 'peer_trusted', 'custom'
);
create type public.task_size as enum ('S', 'M', 'L');
create type public.size_source as enum ('rubric', 'ai', 'teacher', 'group_agreed');
create type public.task_status as enum ('todo', 'doing', 'done');
create type public.connector_provider as enum ('google', 'github', 'microsoft', 'upload');
create type public.storage_provider as enum ('supabase', 'r2', 'b2');
create type public.nudge_type as enum ('notification', 'email', 'urgent');

-- =====================================================================
-- People and classes
-- =====================================================================

-- One row per signed-in person. Created automatically on first sign-in (trigger below).
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  name         text not null,
  school_email text not null,
  role         public.user_role not null default 'student',
  created_at   timestamptz not null default now()
);

-- A teacher's class. Projects can optionally belong to one.
create table public.classes (
  id               uuid primary key default gen_random_uuid(),
  teacher_id       uuid not null references public.profiles (id) on delete cascade,
  name             text not null check (char_length(name) between 1 and 120),
  roster           jsonb not null default '[]',
  scoring_settings jsonb not null default '{}',
  created_at       timestamptz not null default now()
);

create index classes_teacher_id_idx on public.classes (teacher_id);

-- =====================================================================
-- Projects and members
-- =====================================================================

-- Short join codes like "3F9A-0C1D".
create function public.new_invite_code() returns text
language sql volatile set search_path = '' as $$
  select upper(substr(md5(gen_random_uuid()::text), 1, 4) || '-' || substr(md5(gen_random_uuid()::text), 1, 4));
$$;

create table public.projects (
  id                  uuid primary key default gen_random_uuid(),
  class_id            uuid references public.classes (id) on delete set null,
  created_by          uuid references public.profiles (id) on delete set null,
  name                text not null check (char_length(name) between 1 and 120),
  class_name          text,
  due_date            date,
  rubric              text,
  scoring_mode        public.scoring_mode not null default 'automatic',
  -- Balanced preset: content / tasks / peer / activity / communication (SPEC section 6).
  scoring_weights     jsonb not null default
                      '{"content": 35, "tasks": 30, "peer": 20, "activity": 10, "communication": 5}',
  flags_lower_score   boolean not null default false,
  peer_rating_enabled boolean not null default true,
  settings_locked_at  timestamptz,
  invite_code         text not null unique default public.new_invite_code(),
  status              public.project_status not null default 'active',
  created_at          timestamptz not null default now()
);

create index projects_class_id_idx on public.projects (class_id);
create index projects_created_by_idx on public.projects (created_by);

-- Who is in each project. user_id is null for someone invited by email who
-- hasn't joined yet, so the report can show "never joined".
create table public.members (
  id                  uuid primary key default gen_random_uuid(),
  project_id          uuid not null references public.projects (id) on delete cascade,
  user_id             uuid references public.profiles (id) on delete set null,
  invited_email       text,
  role                public.member_role not null default 'member',
  joined_at           timestamptz,
  google_connected_at timestamptz,
  created_at          timestamptz not null default now(),
  unique (project_id, user_id),
  unique (project_id, invited_email),
  check (user_id is not null or invited_email is not null)
);

create index members_user_id_idx on public.members (user_id);

-- =====================================================================
-- Tasks and excused days
-- =====================================================================

create table public.tasks (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 200),
  description  text,
  size         public.task_size not null,
  size_source  public.size_source not null,
  owner_id     uuid references public.profiles (id) on delete set null,
  due_date     date,
  status       public.task_status not null default 'todo',
  agreed_by    uuid[] not null default '{}',
  completed_at timestamptz,
  created_at   timestamptz not null default now()
);

create index tasks_project_id_idx on public.tasks (project_id);
create index tasks_owner_id_idx on public.tasks (owner_id);

-- Sick / away days: nudges pause and activity doesn't count against the student.
create table public.excused_days (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  day          date not null,
  reason       text,
  confirmed_by uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  unique (project_id, user_id, day)
);

-- =====================================================================
-- Connectors, linked files and snapshots
-- =====================================================================

-- Encrypted OAuth tokens. Server-only: no RLS policies.
create table public.connector_accounts (
  user_id          uuid not null references public.profiles (id) on delete cascade,
  provider         public.connector_provider not null,
  encrypted_tokens text not null,
  scopes           text[] not null default '{}',
  connected_at     timestamptz not null default now(),
  token_expires_at timestamptz,
  primary key (user_id, provider)
);

-- A specific file or repo linked to a project.
create table public.linked_items (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects (id) on delete cascade,
  provider    public.connector_provider not null,
  external_id text not null,
  title       text,
  mime_type   text,
  linked_by   uuid references public.profiles (id) on delete set null,
  linked_at   timestamptz not null default now(),
  unique (project_id, provider, external_id)
);

-- Our own copies of each file, gzip-compressed. Raw student text: server-only.
create table public.snapshots (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references public.projects (id) on delete cascade,
  linked_item_id uuid not null references public.linked_items (id) on delete cascade,
  taken_at       timestamptz not null default now(),
  content_gz     bytea not null,
  content_sha256 text not null,
  revision_ref   text,
  delete_after   timestamptz
);

create index snapshots_item_taken_idx on public.snapshots (linked_item_id, taken_at);

-- Periods we couldn't track (for example an expired Google token): shown as
-- "not tracked" in the report, never as inactivity.
create table public.tracking_gaps (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references public.projects (id) on delete cascade,
  linked_item_id uuid not null references public.linked_items (id) on delete cascade,
  user_id        uuid references public.profiles (id) on delete set null,
  gap_from       timestamptz not null,
  gap_to         timestamptz,
  reason         text not null
);

create index tracking_gaps_project_id_idx on public.tracking_gaps (project_id);

-- Level 1 activity: who edited, when, how much.
create table public.activity_events (
  id                    uuid primary key default gen_random_uuid(),
  project_id            uuid not null references public.projects (id) on delete cascade,
  linked_item_id        uuid not null references public.linked_items (id) on delete cascade,
  user_id               uuid references public.profiles (id) on delete set null,
  external_editor_email text,
  type                  text not null,
  occurred_at           timestamptz not null,
  size_of_change        integer not null default 0
);

create index activity_events_project_user_idx on public.activity_events (project_id, user_id);
create index activity_events_item_idx on public.activity_events (linked_item_id);

-- Level 2 results from the Python scoring engine, per person per file.
create table public.attributions (
  project_id      uuid not null references public.projects (id) on delete cascade,
  linked_item_id  uuid not null references public.linked_items (id) on delete cascade,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  chars_written   integer not null default 0,
  chars_surviving integer not null default 0,
  chars_edited    integer not null default 0,
  chars_shared    integer not null default 0,
  computed_at     timestamptz not null default now(),
  primary key (linked_item_id, user_id)
);

create index attributions_project_id_idx on public.attributions (project_id);

-- "We worked on this together": credit is split once the tagged teammate confirms.
create table public.together_tags (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references public.projects (id) on delete cascade,
  linked_item_id uuid not null references public.linked_items (id) on delete cascade,
  section_ref    text not null,
  tagged_by      uuid not null references public.profiles (id) on delete cascade,
  tagged_user_id uuid not null references public.profiles (id) on delete cascade,
  confirmed_at   timestamptz,
  created_at     timestamptz not null default now()
);

create index together_tags_project_id_idx on public.together_tags (project_id);

-- =====================================================================
-- Communication
-- =====================================================================

create table public.messages (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  task_id    uuid references public.tasks (id) on delete cascade,
  sender_id  uuid references public.profiles (id) on delete set null,
  body       text not null check (char_length(body) between 1 and 4000),
  sent_at    timestamptz not null default now(),
  seen_by    uuid[] not null default '{}'
);

create index messages_project_sent_idx on public.messages (project_id, sent_at);

create table public.checkins (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  did        text not null,
  blockers   text,
  created_at timestamptz not null default now()
);

create index checkins_project_id_idx on public.checkins (project_id);

-- Nudges and urgent pings. from_id is null for automatic nudges.
create table public.nudges (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  from_id    uuid references public.profiles (id) on delete set null,
  to_id      uuid not null references public.profiles (id) on delete cascade,
  task_id    uuid references public.tasks (id) on delete set null,
  type       public.nudge_type not null,
  status     text not null default 'sent',
  created_at timestamptz not null default now()
);

create index nudges_project_to_idx on public.nudges (project_id, to_id);

-- =====================================================================
-- Report, scoring and submission
-- =====================================================================

-- Private: each member splits 100 points among teammates. Only totals reach the report.
create table public.peer_ratings (
  project_id uuid not null references public.projects (id) on delete cascade,
  rater_id   uuid not null references public.profiles (id) on delete cascade,
  ratee_id   uuid not null references public.profiles (id) on delete cascade,
  points     integer not null check (points between 0 and 100),
  created_at timestamptz not null default now(),
  primary key (project_id, rater_id, ratee_id),
  check (rater_id <> ratee_id)
);

-- "I think the report is wrong because..."
create table public.report_comments (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id    uuid references public.profiles (id) on delete set null,
  body       text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index report_comments_project_id_idx on public.report_comments (project_id);

-- Patterns shown for human review (big paste, last-minute work, ...).
create table public.flags (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  type       text not null,
  evidence   jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index flags_project_user_idx on public.flags (project_id, user_id);

-- Suggested only; a teacher applies it with one click (or ignores it).
create table public.suggested_deductions (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  amount     numeric(5, 2) not null,
  applied_by uuid references public.profiles (id) on delete set null,
  applied_at timestamptz,
  created_at timestamptz not null default now()
);

create index suggested_deductions_project_idx on public.suggested_deductions (project_id);

create table public.submissions (
  id                 uuid primary key default gen_random_uuid(),
  project_id         uuid not null unique references public.projects (id) on delete cascade,
  frozen_files       jsonb not null default '[]',
  report             jsonb not null default '{}',
  teacher_link_token text not null unique,
  submitted_at       timestamptz not null default now()
);

-- Every uploaded or frozen file, so the server can enforce the per-user 2 GB quota.
create table public.stored_files (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  provider   public.storage_provider not null,
  object_key text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  created_at timestamptz not null default now(),
  unique (provider, object_key)
);

create index stored_files_user_id_idx on public.stored_files (user_id);
create index stored_files_project_id_idx on public.stored_files (project_id);

-- Who changed scoring settings, reassigned tasks, applied deductions, ...
create table public.audit_log (
  id         bigint generated always as identity primary key,
  project_id uuid references public.projects (id) on delete cascade,
  actor_id   uuid references public.profiles (id) on delete set null,
  action     text not null,
  details    jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index audit_log_project_id_idx on public.audit_log (project_id);

-- =====================================================================
-- Access helpers (used by the policies)
-- =====================================================================
-- "security definer" lets these read members/projects without triggering the
-- policies on those tables again (which would loop forever).

create function public.is_project_member(p_project_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members
    where project_id = p_project_id
      and user_id = (select auth.uid())
      and joined_at is not null
  );
$$;

create function public.is_project_teacher(p_project_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.projects p
    join public.classes c on c.id = p.class_id
    where p.id = p_project_id and c.teacher_id = (select auth.uid())
  );
$$;

create function public.can_view_project(p_project_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_project_member(p_project_id) or public.is_project_teacher(p_project_id);
$$;

-- True if the given person is a teammate, or a student in one of my classes.
create function public.shares_project_with(p_user_id uuid) returns boolean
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
    where m.user_id = p_user_id and c.teacher_id = (select auth.uid())
  );
$$;

-- =====================================================================
-- Actions the app calls (RPCs)
-- =====================================================================

-- Creates the project and makes the caller its first member in one step.
create function public.create_project(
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

  insert into public.projects (name, class_name, due_date, created_by)
  values (p_name, p_class_name, p_due_date, v_user)
  returning * into v_project;

  insert into public.members (project_id, user_id, role, joined_at)
  values (v_project.id, v_user, 'creator', now());

  return v_project;
end;
$$;

-- Joins a project by invite code. If the caller was invited by email, that
-- invite row is claimed; otherwise a new member row is added.
create function public.join_project(p_invite_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_email text;
  v_project_id uuid;
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  select id into v_project_id
  from public.projects
  where invite_code = upper(trim(p_invite_code)) and status = 'active';

  if v_project_id is null then
    raise exception 'Invite code not found' using errcode = 'P0002';
  end if;

  -- Already a member: nothing to do.
  if exists (select 1 from public.members where project_id = v_project_id and user_id = v_user) then
    return v_project_id;
  end if;

  select school_email into v_email from public.profiles where id = v_user;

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

-- Creates the profile on first sign-in, using the name Google provides.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, school_email)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(coalesce(new.email, ''), '@', 1)
    ),
    coalesce(new.email, '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only signed-in users may call these functions.
revoke execute on function
  public.new_invite_code(),
  public.is_project_member(uuid),
  public.is_project_teacher(uuid),
  public.can_view_project(uuid),
  public.shares_project_with(uuid),
  public.create_project(text, text, date),
  public.join_project(text),
  public.handle_new_user()
from public, anon;

grant execute on function
  public.new_invite_code(),
  public.is_project_member(uuid),
  public.is_project_teacher(uuid),
  public.can_view_project(uuid),
  public.shares_project_with(uuid),
  public.create_project(text, text, date),
  public.join_project(text)
to authenticated;

-- =====================================================================
-- Row-level security
-- =====================================================================

alter table public.profiles             enable row level security;
alter table public.classes              enable row level security;
alter table public.projects             enable row level security;
alter table public.members              enable row level security;
alter table public.tasks                enable row level security;
alter table public.excused_days         enable row level security;
alter table public.connector_accounts   enable row level security;
alter table public.linked_items         enable row level security;
alter table public.snapshots            enable row level security;
alter table public.tracking_gaps        enable row level security;
alter table public.activity_events      enable row level security;
alter table public.attributions         enable row level security;
alter table public.together_tags        enable row level security;
alter table public.messages             enable row level security;
alter table public.checkins             enable row level security;
alter table public.nudges               enable row level security;
alter table public.peer_ratings         enable row level security;
alter table public.report_comments      enable row level security;
alter table public.flags                enable row level security;
alter table public.suggested_deductions enable row level security;
alter table public.submissions          enable row level security;
alter table public.stored_files         enable row level security;
alter table public.audit_log            enable row level security;

-- connector_accounts and snapshots intentionally have no policies:
-- only the server (service role) can read Google tokens or raw student text.

-- ---------- profiles ----------
create policy "See own profile and teammates"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.shares_project_with(id));

create policy "Edit own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Only the name can be changed by the user, so nobody can make themselves a teacher.
revoke update on public.profiles from authenticated;
grant update (name) on public.profiles to authenticated;

-- ---------- classes ----------
create policy "Teachers see own classes"
  on public.classes for select to authenticated
  using (teacher_id = (select auth.uid()));

create policy "Teachers create classes"
  on public.classes for insert to authenticated
  with check (
    teacher_id = (select auth.uid())
    and exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'teacher')
  );

create policy "Teachers edit own classes"
  on public.classes for update to authenticated
  using (teacher_id = (select auth.uid()))
  with check (teacher_id = (select auth.uid()));

create policy "Teachers delete own classes"
  on public.classes for delete to authenticated
  using (teacher_id = (select auth.uid()));

-- ---------- projects ----------
-- New projects go through create_project(), so there is no insert policy.
create policy "Members and teacher see project"
  on public.projects for select to authenticated
  using (public.can_view_project(id));

create policy "Creator or teacher edits project"
  on public.projects for update to authenticated
  using (created_by = (select auth.uid()) or public.is_project_teacher(id))
  with check (created_by = (select auth.uid()) or public.is_project_teacher(id));

create policy "Creator deletes project"
  on public.projects for delete to authenticated
  using (created_by = (select auth.uid()));

-- Row policies can't compare old and new values, so this trigger guards the
-- columns users must not change freely. Server code (no signed-in user) is exempt.
create function public.guard_project_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    return new;
  end if;

  -- Linking a project to a class gives that teacher everyone's activity, so it
  -- goes through a server-side flow where the teacher agrees, never a direct edit.
  if new.class_id is distinct from old.class_id then
    raise exception 'class_id can only be changed by the server'
      using errcode = '42501';
  end if;

  if new.created_by is distinct from old.created_by then
    raise exception 'created_by cannot be changed'
      using errcode = '42501';
  end if;

  -- Scoring settings lock when the project starts (SPEC section 6).
  if old.settings_locked_at is not null and (
       new.settings_locked_at  is distinct from old.settings_locked_at
    or new.scoring_mode        is distinct from old.scoring_mode
    or new.scoring_weights     is distinct from old.scoring_weights
    or new.flags_lower_score   is distinct from old.flags_lower_score
    or new.peer_rating_enabled is distinct from old.peer_rating_enabled
  ) then
    raise exception 'scoring settings are locked for this project'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger projects_guard_update
  before update on public.projects
  for each row execute function public.guard_project_update();

-- ---------- members ----------
create policy "Members and teacher see member list"
  on public.members for select to authenticated
  using (public.can_view_project(project_id));

create policy "Creator invites by email"
  on public.members for insert to authenticated
  with check (
    user_id is null
    and invited_email is not null
    and exists (select 1 from public.projects where id = project_id and created_by = (select auth.uid()))
  );

create policy "Leave project or creator removes member"
  on public.members for delete to authenticated
  using (
    user_id = (select auth.uid())
    or exists (select 1 from public.projects where id = project_id and created_by = (select auth.uid()))
  );

-- ---------- tasks ----------
create policy "Members and teacher see tasks"
  on public.tasks for select to authenticated
  using (public.can_view_project(project_id));

create policy "Members add tasks"
  on public.tasks for insert to authenticated
  with check (public.is_project_member(project_id));

create policy "Members edit tasks"
  on public.tasks for update to authenticated
  using (public.is_project_member(project_id))
  with check (public.is_project_member(project_id));

create policy "Members delete tasks"
  on public.tasks for delete to authenticated
  using (public.is_project_member(project_id));

-- ---------- excused_days ----------
create policy "See own excused days, teacher sees all"
  on public.excused_days for select to authenticated
  using (user_id = (select auth.uid()) or public.is_project_teacher(project_id));

create policy "Add own excused day"
  on public.excused_days for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and confirmed_by is null
    and public.is_project_member(project_id)
  );

create policy "Teacher confirms excused days"
  on public.excused_days for update to authenticated
  using (public.is_project_teacher(project_id))
  with check (public.is_project_teacher(project_id));

create policy "Remove own unconfirmed excused day"
  on public.excused_days for delete to authenticated
  using (user_id = (select auth.uid()) and confirmed_by is null);

-- ---------- linked_items (writes are server-only: linking checks edit access first) ----------
create policy "Members and teacher see linked files"
  on public.linked_items for select to authenticated
  using (public.can_view_project(project_id));

-- ---------- tracking_gaps, attributions, submissions, audit_log (writes are server-only) ----------
create policy "Members and teacher see tracking gaps"
  on public.tracking_gaps for select to authenticated
  using (public.can_view_project(project_id));

create policy "Members and teacher see attributions"
  on public.attributions for select to authenticated
  using (public.can_view_project(project_id));

create policy "Members and teacher see submission"
  on public.submissions for select to authenticated
  using (public.can_view_project(project_id));

create policy "Members and teacher see audit log"
  on public.audit_log for select to authenticated
  using (project_id is not null and public.can_view_project(project_id));

-- ---------- activity_events (detailed timelines: only the student and the teacher) ----------
create policy "See own activity, teacher sees all"
  on public.activity_events for select to authenticated
  using (user_id = (select auth.uid()) or public.is_project_teacher(project_id));

-- ---------- together_tags ----------
create policy "Members and teacher see together tags"
  on public.together_tags for select to authenticated
  using (public.can_view_project(project_id));

create policy "Members tag teammates"
  on public.together_tags for insert to authenticated
  with check (
    tagged_by = (select auth.uid())
    and confirmed_at is null
    and public.is_project_member(project_id)
  );

create policy "Tagged teammate confirms"
  on public.together_tags for update to authenticated
  using (tagged_user_id = (select auth.uid()))
  with check (tagged_user_id = (select auth.uid()));

-- The tagged teammate can only set confirmed_at, nothing else.
revoke update on public.together_tags from authenticated;
grant update (confirmed_at) on public.together_tags to authenticated;

-- ---------- messages, checkins, report_comments ----------
create policy "Members and teacher see messages"
  on public.messages for select to authenticated
  using (public.can_view_project(project_id));

create policy "Members send messages"
  on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and public.is_project_member(project_id));

create policy "Members and teacher see check-ins"
  on public.checkins for select to authenticated
  using (public.can_view_project(project_id));

create policy "Members post own check-ins"
  on public.checkins for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_project_member(project_id));

create policy "Members and teacher see report comments"
  on public.report_comments for select to authenticated
  using (public.can_view_project(project_id));

create policy "Members post own report comments"
  on public.report_comments for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_project_member(project_id));

-- ---------- nudges (writes are server-only: quiet hours and daily limits live there) ----------
create policy "Sender, recipient or teacher sees nudges"
  on public.nudges for select to authenticated
  using (
    from_id = (select auth.uid())
    or to_id = (select auth.uid())
    or public.is_project_teacher(project_id)
  );

-- ---------- peer_ratings (private: each rater sees only their own rows) ----------
create policy "Raters see own ratings"
  on public.peer_ratings for select to authenticated
  using (rater_id = (select auth.uid()));

create policy "Raters rate teammates"
  on public.peer_ratings for insert to authenticated
  with check (
    rater_id = (select auth.uid())
    and public.is_project_member(project_id)
    and exists (
      select 1 from public.members
      where project_id = peer_ratings.project_id
        and user_id = peer_ratings.ratee_id
        and joined_at is not null
    )
  );

-- The edited row must pass the same checks as a new one, so a rating can't be
-- moved to another project or onto someone who isn't a member.
create policy "Raters change own ratings"
  on public.peer_ratings for update to authenticated
  using (rater_id = (select auth.uid()))
  with check (
    rater_id = (select auth.uid())
    and public.is_project_member(project_id)
    and exists (
      select 1 from public.members
      where project_id = peer_ratings.project_id
        and user_id = peer_ratings.ratee_id
        and joined_at is not null
    )
  );

-- ---------- flags ----------
create policy "See own flags, teacher sees all"
  on public.flags for select to authenticated
  using (user_id = (select auth.uid()) or public.is_project_teacher(project_id));

-- ---------- suggested_deductions ----------
create policy "See own deductions, teacher sees all"
  on public.suggested_deductions for select to authenticated
  using (user_id = (select auth.uid()) or public.is_project_teacher(project_id));

create policy "Teacher applies deductions"
  on public.suggested_deductions for update to authenticated
  using (public.is_project_teacher(project_id))
  with check (public.is_project_teacher(project_id) and applied_by = (select auth.uid()));

-- The teacher can only fill in who applied it and when.
revoke update on public.suggested_deductions from authenticated;
grant update (applied_by, applied_at) on public.suggested_deductions to authenticated;

-- ---------- stored_files (writes are server-only: the 2 GB quota is checked there) ----------
create policy "See own files and project files"
  on public.stored_files for select to authenticated
  using (
    user_id = (select auth.uid())
    or (project_id is not null and public.can_view_project(project_id))
  );

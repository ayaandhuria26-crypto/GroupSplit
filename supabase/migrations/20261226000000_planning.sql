-- Saying how it's going, finding a time to meet, and notifications on a phone.
-- All of it stays in the group: a teacher can't read it, and it changes no score.

-- Everything from here to "commit" counts together: if one line fails, nothing
-- of this file stays behind.
begin;

do $$
begin
  if to_regclass('public.statuses') is not null then
    raise exception 'This file is loaded already. There is nothing left to do.';
  end if;
end;
$$;

-- =====================================================================
-- "I'm stuck" and "Busy this week"
-- =====================================================================

create table public.statuses (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('stuck', 'busy')),
  note       text check (char_length(note) between 1 and 200),
  -- The last day somebody is busy. Being stuck ends when they say so.
  until_day  date check (until_day between '2000-01-01' and '2099-12-31'),
  set_at     timestamptz not null default now(),
  primary key (project_id, user_id),
  check ((kind = 'busy') = (until_day is not null))
);

alter table public.statuses enable row level security;
revoke all on public.statuses from anon, authenticated;
grant select, insert, update, delete on public.statuses to authenticated;
grant all on public.statuses to service_role;

create policy "Members see statuses"
  on public.statuses for select to authenticated
  using (public.is_project_member(project_id));

create policy "Members set their own status"
  on public.statuses for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_work_on_project(project_id));

create policy "Members change their own status"
  on public.statuses for update to authenticated
  using (user_id = (select auth.uid()) and public.can_work_on_project(project_id))
  with check (user_id = (select auth.uid()) and public.can_work_on_project(project_id));

create policy "Members clear their own status"
  on public.statuses for delete to authenticated
  using (user_id = (select auth.uid()) and public.can_work_on_project(project_id));

-- =====================================================================
-- Finding a time to meet
-- =====================================================================
-- Somebody asks when everyone is free, everyone marks hours, and one is picked.
-- An hour is written in school time, like 2027-02-21T16.

create table public.meetings (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  topic      text not null check (char_length(topic) between 1 and 120),
  first_day  date not null check (first_day between '2000-01-01' and '2099-12-31'),
  days       smallint not null check (days between 1 and 7),
  first_hour smallint not null check (first_hour >= 0),
  last_hour  smallint not null check (last_hour between 1 and 24),
  picked     text check (picked ~ '^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3])$' and left(picked, 10)::date >= '2000-01-01'),
  created_at timestamptz not null default now(),
  check (first_hour < last_hour)
);

create index meetings_project_id_idx on public.meetings (project_id);
-- One question at a time, or people answer different ones.
create unique index meetings_one_open on public.meetings (project_id) where picked is null;

alter table public.meetings enable row level security;
-- After asking, only the picked hour can still change.
revoke all on public.meetings from anon, authenticated;
grant select, insert, delete, update (picked) on public.meetings to authenticated;
grant all on public.meetings to service_role;

create policy "Members see meetings"
  on public.meetings for select to authenticated
  using (public.is_project_member(project_id));

create policy "Members ask for a meeting"
  on public.meetings for insert to authenticated
  with check (created_by = (select auth.uid()) and picked is null and public.can_work_on_project(project_id));

-- Only while there is none. Of two people picking at once, the first one counts.
create policy "Members pick the hour"
  on public.meetings for update to authenticated
  using (picked is null and public.can_work_on_project(project_id))
  with check (public.can_work_on_project(project_id));

create policy "Whoever asked, or started the project, cancels it"
  on public.meetings for delete to authenticated
  using (
    public.can_work_on_project(project_id)
    and (
      created_by = (select auth.uid())
      or public.is_project_creator(project_id)
      -- When every hour is over and none was picked, anyone may ask again.
      or (picked is null
          and first_day + days - 1 + make_time(last_hour - 1, 0, 0) <= now() at time zone 'America/New_York')
    )
  );

create table public.meeting_answers (
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  -- Empty means that none of the hours work.
  free       text[] not null check (
    cardinality(free) <= 168 and array_to_string(free, ' ') ~ '^(\d{4}-\d{2}-\d{2}T\d{2}( |$))*$'
  ),
  created_at timestamptz not null default now(),
  primary key (meeting_id, user_id)
);

alter table public.meeting_answers enable row level security;
revoke all on public.meeting_answers from anon, authenticated;
grant select, insert, update on public.meeting_answers to authenticated;
grant all on public.meeting_answers to service_role;

create policy "Members see when others are free"
  on public.meeting_answers for select to authenticated
  using (exists (select 1 from public.meetings m where m.id = meeting_id and public.is_project_member(m.project_id)));

create policy "Members say when they are free"
  on public.meeting_answers for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.meetings m where m.id = meeting_id and public.can_work_on_project(m.project_id))
  );

create policy "Members change when they are free"
  on public.meeting_answers for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.meetings m where m.id = meeting_id and public.can_work_on_project(m.project_id))
  );

-- =====================================================================
-- Several tasks at once
-- =====================================================================
-- now() is the same for everything saved together, and the board sorts by it.
-- This clock moves on with every row, so tasks from a rubric keep their order.

alter table public.tasks alter column created_at set default clock_timestamp();

-- =====================================================================
-- Notifications on a phone or laptop
-- =====================================================================
-- The address a browser gave out for notifications, and the two keys that only
-- this browser can open them with. The server writes them, because it has to
-- check that the address belongs to a real notification service.

create table public.push_devices (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  endpoint   text not null unique check (char_length(endpoint) <= 1000),
  p256dh     text not null check (char_length(p256dh) <= 200),
  auth       text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);

create index push_devices_user_id_idx on public.push_devices (user_id);

-- One person can't collect hundreds of addresses that the server then writes to.
create function public.keep_newest_devices() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.push_devices
  where user_id = new.user_id
    and id not in (select id from public.push_devices
                   where user_id = new.user_id order by created_at desc limit 10);
  return null;
end;
$$;

revoke execute on function public.keep_newest_devices() from public, anon, authenticated;

create trigger push_devices_keep_newest
  after insert or update of user_id on public.push_devices
  for each row execute function public.keep_newest_devices();

alter table public.push_devices enable row level security;
revoke all on public.push_devices from anon, authenticated;
grant select, delete on public.push_devices to authenticated;
grant all on public.push_devices to service_role;

create policy "People see their own devices"
  on public.push_devices for select to authenticated
  using (user_id = (select auth.uid()));

create policy "People remove their own devices"
  on public.push_devices for delete to authenticated
  using (user_id = (select auth.uid()));

commit;

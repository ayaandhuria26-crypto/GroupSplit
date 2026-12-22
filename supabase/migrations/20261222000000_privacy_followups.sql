-- Privacy follow-ups found by supabase/tests/rls.test.sql:
--   1. A member the creator removed could rejoin with the same invite code.
--   2. A creator who left the project kept creator powers (edit, delete, invite, remove).
--   3. A teacher confirming an excused day could rewrite any column of that row.

-- =====================================================================
-- Creator powers require still being a member
-- =====================================================================

create function public.is_project_creator(p_project_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.projects p
    join public.members m on m.project_id = p.id
    where p.id = p_project_id
      and p.created_by = (select auth.uid())
      and m.user_id = (select auth.uid())
      and m.joined_at is not null
  );
$$;

revoke execute on function public.is_project_creator(uuid) from public, anon;
grant execute on function public.is_project_creator(uuid) to authenticated;

drop policy "Creator or teacher edits project" on public.projects;
create policy "Creator or teacher edits project"
  on public.projects for update to authenticated
  using (public.is_project_creator(id) or public.is_project_teacher(id))
  with check (public.is_project_creator(id) or public.is_project_teacher(id));

drop policy "Creator deletes project" on public.projects;
create policy "Creator deletes project"
  on public.projects for delete to authenticated
  using (public.is_project_creator(id));

drop policy "Creator invites by email" on public.members;
create policy "Creator invites by email"
  on public.members for insert to authenticated
  with check (
    user_id is null
    and invited_email is not null
    and public.is_project_creator(project_id)
  );

drop policy "Leave project or creator removes member" on public.members;
create policy "Leave project or creator removes member"
  on public.members for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_project_creator(project_id));

-- =====================================================================
-- Removed members can't rejoin with the invite code
-- =====================================================================
-- Leaving on your own doesn't block rejoining; being removed by the creator
-- does, until the creator lifts it.

create table public.project_removals (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  removed_by uuid references public.profiles (id) on delete set null,
  removed_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

alter table public.project_removals enable row level security;

create policy "Creator sees removals"
  on public.project_removals for select to authenticated
  using (public.is_project_creator(project_id));

create policy "Creator lifts a removal"
  on public.project_removals for delete to authenticated
  using (public.is_project_creator(project_id));

-- Rows are written only by the trigger below, so there is no insert policy.
create function public.record_member_removal() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := (select auth.uid());
begin
  if old.user_id is not null and v_actor is not null and v_actor <> old.user_id then
    insert into public.project_removals (project_id, user_id, removed_by)
    values (old.project_id, old.user_id, v_actor)
    on conflict (project_id, user_id) do update
      set removed_by = excluded.removed_by, removed_at = now();
  end if;
  return old;
end;
$$;

revoke execute on function public.record_member_removal() from public, anon, authenticated;

create trigger members_record_removal
  after delete on public.members
  for each row execute function public.record_member_removal();

create or replace function public.join_project(p_invite_code text) returns uuid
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

  if exists (select 1 from public.project_removals where project_id = v_project_id and user_id = v_user) then
    -- Own code so the app can tell this apart from "not signed in" (42501).
    raise exception 'Removed from this project' using errcode = 'GS403';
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

-- =====================================================================
-- Teachers can only confirm (or un-confirm) an excused day
-- =====================================================================

revoke update on public.excused_days from authenticated;
grant update (confirmed_by) on public.excused_days to authenticated;

drop policy "Teacher confirms excused days" on public.excused_days;
create policy "Teacher confirms excused days"
  on public.excused_days for update to authenticated
  using (public.is_project_teacher(project_id))
  with check (
    public.is_project_teacher(project_id)
    and (confirmed_by is null or confirmed_by = (select auth.uid()))
  );

-- Task agreement (SPEC feature 3: "everyone agrees to the split").
--
-- Until now any member could write tasks.agreed_by directly, so one person
-- could mark the whole group as agreeing. Agreement now only changes through
-- agree_to_task() / withdraw_task_agreement(), each acting for the caller alone.
--
-- Rules kept by the trigger below:
--   - Changing what was agreed to (title, description, size, owner) clears the
--     agreement; the person making the change counts as agreeing to it.
--   - completed_at follows status: set when a task becomes done, cleared when it leaves done.
--   - The owner must be a joined member of the same project (or nobody).
--   - Students may only use the "group_agreed" size source; rubric and teacher
--     sizes come from the teacher, AI sizes from the server (SPEC feature 3).

-- =====================================================================
-- Column grants: agreed_by and completed_at are never written by clients
-- =====================================================================

revoke insert, update on public.tasks from authenticated;

grant insert (project_id, title, description, size, size_source, owner_id, due_date, status)
  on public.tasks to authenticated;

grant update (title, description, size, size_source, owner_id, due_date, status)
  on public.tasks to authenticated;

-- =====================================================================
-- Trigger
-- =====================================================================

create function public.guard_task_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := (select auth.uid());
begin
  if new.owner_id is not null and not exists (
    select 1 from public.members
    where project_id = new.project_id and user_id = new.owner_id and joined_at is not null
  ) then
    raise exception 'Task owner must be a member of the project' using errcode = '23514';
  end if;

  if v_actor is not null
     and new.size_source <> 'group_agreed'
     and (tg_op = 'INSERT' or new.size_source is distinct from old.size_source)
     and not public.is_project_teacher(new.project_id)
  then
    raise exception 'Only the teacher can set this size source' using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    new.agreed_by := case when v_actor is null then '{}'::uuid[] else array[v_actor] end;
  elsif new.title       is distinct from old.title
     or new.description is distinct from old.description
     or new.size        is distinct from old.size
     or new.owner_id    is distinct from old.owner_id
  then
    new.agreed_by := case when v_actor is null then '{}'::uuid[] else array[v_actor] end;
  end if;

  if new.status = 'done' and (tg_op = 'INSERT' or old.status <> 'done') then
    new.completed_at := now();
  elsif new.status <> 'done' then
    new.completed_at := null;
  end if;

  return new;
end;
$$;

revoke execute on function public.guard_task_write() from public, anon, authenticated;

create trigger tasks_guard_write
  before insert or update on public.tasks
  for each row execute function public.guard_task_write();

-- =====================================================================
-- Agreement actions
-- =====================================================================

-- Both return the task's new agreed_by list. "Not found" covers tasks in
-- projects the caller isn't a member of, so ids can't be probed.

create function public.agree_to_task(p_task_id uuid) returns uuid[]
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

  if v_project_id is null or not public.is_project_member(v_project_id) then
    raise exception 'Task not found' using errcode = 'P0002';
  end if;

  update public.tasks
  set agreed_by = case when v_user = any (agreed_by) then agreed_by else array_append(agreed_by, v_user) end
  where id = p_task_id
  returning agreed_by into v_agreed;

  return v_agreed;
end;
$$;

create function public.withdraw_task_agreement(p_task_id uuid) returns uuid[]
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

  if v_project_id is null or not public.is_project_member(v_project_id) then
    raise exception 'Task not found' using errcode = 'P0002';
  end if;

  update public.tasks
  set agreed_by = array_remove(agreed_by, v_user)
  where id = p_task_id
  returning agreed_by into v_agreed;

  return v_agreed;
end;
$$;

revoke execute on function
  public.agree_to_task(uuid),
  public.withdraw_task_agreement(uuid)
from public, anon;

grant execute on function
  public.agree_to_task(uuid),
  public.withdraw_task_agreement(uuid)
to authenticated;

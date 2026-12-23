-- Bookkeeping for the snapshot job (SPEC section 4): which files are due for a
-- check, what we last saw, and periods we couldn't track.
--
-- All functions here are for the server's secret key only.

create table public.tracking_state (
  linked_item_id   uuid primary key references public.linked_items (id) on delete cascade,
  project_id       uuid not null references public.projects (id) on delete cascade,
  last_attempt_at  timestamptz,
  last_success_at  timestamptz,
  -- Google's modifiedTime at the last successful check.
  file_modified_at timestamptz,
  content_sha256   text
);

create index tracking_state_last_attempt_idx on public.tracking_state (last_attempt_at nulls first);
create index tracking_state_project_id_idx on public.tracking_state (project_id);

alter table public.tracking_state enable row level security;

create policy "Members and teacher see tracking state"
  on public.tracking_state for select to authenticated
  using (public.can_view_project(project_id));

-- A file has at most one open gap.
create unique index tracking_gaps_one_open_idx on public.tracking_gaps (linked_item_id) where gap_to is null;

-- Hands out files that haven't been checked recently and marks them as taken,
-- so two overlapping runs never check the same file.
create function public.claim_snapshot_items(p_limit integer, p_min_age_seconds integer)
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
  returning s.linked_item_id, s.project_id, l.external_id, l.linked_by,
            s.last_success_at, s.file_modified_at, s.content_sha256;
end;
$$;

-- Saves one successful check in a single transaction: the snapshot (if the text
-- changed), who edited, and the end of any gap.
create function public.record_snapshot_check(
  p_linked_item_id   uuid,
  p_checked_at       timestamptz,
  p_file_modified_at timestamptz,
  p_title            text,
  p_content_sha256   text,
  p_content_gz       bytea default null,
  p_revision_ref     text default null,
  p_events           jsonb default '[]',
  p_paused_from      timestamptz default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_project_id uuid;
begin
  update public.linked_items set title = p_title
  where id = p_linked_item_id
  returning project_id into v_project_id;

  -- Unlinked while we were checking it.
  if v_project_id is null then
    return;
  end if;

  if p_content_gz is not null then
    insert into public.snapshots
      (project_id, linked_item_id, taken_at, content_gz, content_sha256, revision_ref)
    values
      (v_project_id, p_linked_item_id, p_checked_at, p_content_gz, p_content_sha256, p_revision_ref);
  end if;

  insert into public.activity_events
    (project_id, linked_item_id, user_id, external_editor_email, type, occurred_at, size_of_change)
  select v_project_id, p_linked_item_id, e.user_id, e.email, e.type, e.occurred_at, e.size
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
end;
$$;

-- Opens a gap that starts at the last moment we know we had the file.
create function public.record_tracking_failure(p_linked_item_id uuid, p_reason text) returns void
language sql security definer set search_path = '' as $$
  insert into public.tracking_gaps (project_id, linked_item_id, user_id, gap_from, reason)
  select l.project_id, l.id, l.linked_by, coalesce(s.last_success_at, l.linked_at), p_reason
  from public.linked_items l
  left join public.tracking_state s on s.linked_item_id = l.id
  where l.id = p_linked_item_id
  on conflict (linked_item_id) where gap_to is null do update set reason = excluded.reason;
$$;

revoke execute on function
  public.claim_snapshot_items(integer, integer),
  public.record_snapshot_check(uuid, timestamptz, timestamptz, text, text, bytea, text, jsonb, timestamptz),
  public.record_tracking_failure(uuid, text)
from public, anon, authenticated;

grant execute on function
  public.claim_snapshot_items(integer, integer),
  public.record_snapshot_check(uuid, timestamptz, timestamptz, text, text, bytea, text, jsonb, timestamptz),
  public.record_tracking_failure(uuid, text)
to service_role;

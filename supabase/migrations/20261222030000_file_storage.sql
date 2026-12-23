-- File storage: a private bucket, and a quota check that can't be beaten by
-- uploading several files at the same moment.

-- The guard lets the schema also load on a plain Postgres, where Supabase's
-- storage tables don't exist.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public)
    values ('project-files', 'project-files', false)
    on conflict (id) do nothing;
  end if;
end;
$$;

-- Records the file before it is uploaded. Returns null when it doesn't fit.
create function public.reserve_stored_file(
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

  insert into public.stored_files (project_id, user_id, provider, object_key, size_bytes)
  values (p_project_id, p_user_id, p_provider, p_object_key, p_size_bytes)
  returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function
  public.reserve_stored_file(uuid, uuid, public.storage_provider, text, bigint, bigint)
from public, anon, authenticated;

grant execute on function
  public.reserve_stored_file(uuid, uuid, public.storage_provider, text, bigint, bigint)
to service_role;

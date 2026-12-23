-- Tests for supabase/migrations/20261222030000_file_storage.sql.
--
-- Run with:  supabase test db

begin;

create extension if not exists pgtap with schema extensions;

select plan(5);

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'alice@school.test', '{"full_name": "Alice"}'),
  ('22222222-2222-2222-2222-222222222222', 'bob@school.test',   '{"full_name": "Bob"}');

select ok(
  public.reserve_stored_file('11111111-1111-1111-1111-111111111111', null, 'supabase', 'a/1', 60, 100) is not null,
  'a file that fits is reserved'
);
select is(
  public.reserve_stored_file('11111111-1111-1111-1111-111111111111', null, 'supabase', 'a/2', 41, 100), null,
  'a file over the quota is refused'
);
select ok(
  public.reserve_stored_file('11111111-1111-1111-1111-111111111111', null, 'supabase', 'a/3', 40, 100) is not null,
  'a file that exactly fills the quota is allowed'
);
select ok(
  public.reserve_stored_file('22222222-2222-2222-2222-222222222222', null, 'supabase', 'b/1', 100, 100) is not null,
  'each person has their own quota'
);

set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select throws_ok(
  $$ select public.reserve_stored_file('11111111-1111-1111-1111-111111111111', null, 'supabase', 'a/9', 1, 999999) $$,
  '42501', null, 'users cannot choose their own quota'
);

select * from finish();

rollback;

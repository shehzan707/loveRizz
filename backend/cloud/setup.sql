-- Independent LoveRizz project only. Client roles have no record access.
begin;
create table if not exists public.loverizz_records (
  key text primary key,
  value jsonb not null
);
alter table public.loverizz_records enable row level security;
revoke all on table public.loverizz_records from public, anon, authenticated;
grant select,insert,update,delete on table public.loverizz_records to service_role;
insert into public.loverizz_records values ('revision','0') on conflict do nothing;

-- Every mutation (including a session write) advances the same revision.
-- A read/modify/write operation can only commit against its original snapshot.
create or replace function public.loverizz_commit(expected bigint, puts jsonb, removals text[])
returns boolean language plpgsql security invoker set search_path='' as $$
declare current_revision bigint;
begin
  select value::bigint into strict current_revision from public.loverizz_records
  where key='revision' for update;
  if expected is not null and expected <> current_revision then return false; end if;
  if puts ? 'revision' or 'revision'=any(removals) then raise exception 'Reserved key'; end if;
  delete from public.loverizz_records where key=any(removals);
  insert into public.loverizz_records(key,value) select key,value from jsonb_each(puts)
    on conflict(key) do update set value=excluded.value;
  update public.loverizz_records set value=to_jsonb(current_revision+1) where key='revision';
  return true;
end;
$$;
revoke all on function public.loverizz_commit(bigint,jsonb,text[]) from public, anon, authenticated;
grant execute on function public.loverizz_commit(bigint,jsonb,text[]) to service_role;
notify pgrst, 'reload schema';
commit;
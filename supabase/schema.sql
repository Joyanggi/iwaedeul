begin;

create table if not exists public.records (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tbl text not null check (tbl in ('routines', 'exercises', 'sessions', 'settings', 'exerciseNotes', 'dietPlans', 'dietDays')),
  pk text not null check (length(pk) between 1 and 200),
  data jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default clock_timestamp(),
  primary key (user_id, tbl, pk),
  check ((deleted and data is null) or (not deleted and data is not null))
);
create index if not exists records_user_updated on public.records (user_id, updated_at);

alter table public.records enable row level security;
revoke all on public.records from public, anon, authenticated;
grant select, insert, update on public.records to authenticated;

drop policy if exists records_select on public.records;
create policy records_select on public.records for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists records_insert on public.records;
create policy records_insert on public.records for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists records_update on public.records;
create policy records_update on public.records for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create or replace function public.records_touch() returns trigger language plpgsql as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
drop trigger if exists records_touch on public.records;
create trigger records_touch before insert or update on public.records
  for each row execute function public.records_touch();

create or replace function public.delete_my_account() returns void
  language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_my_account() from public, anon, authenticated;
grant execute on function public.delete_my_account() to authenticated;

commit;

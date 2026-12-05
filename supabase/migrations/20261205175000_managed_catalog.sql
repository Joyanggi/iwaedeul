create schema catalog;
revoke all on schema catalog from public, anon, authenticated;

create table catalog.revisions (
  kind text primary key,
  revision bigint not null default 0
);

insert into catalog.revisions (kind) values ('exercise'), ('food');

create table catalog.items (
  kind text not null references catalog.revisions(kind),
  id text not null check (length(id) between 1 and 200 and id !~ '[[:cntrl:]@]' and id not like 'custom-%'),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 24000),
  active boolean not null default true,
  revision bigint not null check (revision >= 0),
  updated_at timestamptz not null default statement_timestamp(),
  primary key (kind, id),
  check (data ->> 'id' is not distinct from id and coalesce(length(btrim(data ->> 'name')), 0) > 0),
  check (kind <> 'exercise' or (data ->> 'custom') is null)
);
create unique index catalog_changes_revision on catalog.items (kind, revision) where revision > 0;

revoke all on all tables in schema catalog from public, anon, authenticated;
alter table catalog.items enable row level security;
alter table catalog.revisions enable row level security;

create function catalog.mark_change() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Archive items by setting active = false';
  end if;
  if tg_op = 'UPDATE' then
    if new.kind <> old.kind or new.id <> old.id then
      raise exception 'Catalog item identifiers are permanent';
    end if;
    if new.data = old.data and new.active = old.active then
      return old;
    end if;
  elsif new.revision = 0 and new.active then
    -- Exact copies of the app-bundled catalog are already available on devices.
    return new;
  end if;
  -- The row lock assigns revisions in commit order for each independently synced kind.
  update catalog.revisions set revision = revision + 1 where kind = new.kind returning revision into new.revision;
  new.updated_at := statement_timestamp();
  return new;
end;
$$;

create trigger catalog_mark_change before insert or update or delete on catalog.items
for each row execute function catalog.mark_change();

create function public.managed_catalog_changes(p_kind text, p_after bigint)
returns table (id text, data jsonb, active boolean, revision bigint)
language sql stable security definer set search_path = '' as $$
  select item.id, item.data, item.active, item.revision
  from catalog.items as item
  where item.kind = p_kind and item.revision > 0 and item.revision > greatest(p_after, 0)
  order by item.revision
  limit 250;
$$;

revoke all on function catalog.mark_change() from public, anon, authenticated;
revoke all on function public.managed_catalog_changes(text, bigint) from public, anon, authenticated;
grant execute on function public.managed_catalog_changes(text, bigint) to anon, authenticated;

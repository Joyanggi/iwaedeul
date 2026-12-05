create schema if not exists community_catalog;
revoke all on schema community_catalog from public, anon, authenticated;

create function community_catalog.acceptable(value text, maximum integer)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(char_length(btrim(value)) between 1 and maximum
    and value !~ '[[:cntrl:]<>@]'
    and value !~* '(https?[:/]|www[.]|[0-9]{3}[- ]?[0-9]{3,4}[- ]?[0-9]{4}|씨발|시발|개새끼|병신|좆)', false)
$$;

create table community_catalog.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  id uuid not null unique default gen_random_uuid(),
  nickname text not null check (community_catalog.acceptable(nickname, 20))
);

create table community_catalog.entries (
  id uuid primary key,
  author uuid not null references community_catalog.profiles(user_id) on delete cascade,
  kind text not null check (kind in ('food', 'exercise')),
  name text not null check (community_catalog.acceptable(name, 80)),
  muscle text check (muscle is null or community_catalog.acceptable(muscle, 30)),
  basis numeric check (basis > 0 and basis <= 10000),
  unit text check (unit in ('g', 'mL')),
  kcal numeric check (kcal between 0 and 100000),
  protein numeric check (protein between 0 and 10000),
  carbs numeric check (carbs between 0 and 10000),
  fat numeric check (fat between 0 and 10000),
  check ((kind = 'exercise' and muscle is not null and basis is null and unit is null
         and kcal is null and protein is null and carbs is null and fat is null)
      or (kind = 'food' and muscle is null and basis is not null and unit is not null
         and num_nonnulls(kcal, protein, carbs, fat) > 0)),
  hidden boolean not null default false,
  created_at timestamptz not null default statement_timestamp()
);
create index community_entries_kind on community_catalog.entries(kind, created_at desc) where not hidden;
create index community_entries_author on community_catalog.entries(author);

create table community_catalog.stars (
  entry_id uuid references community_catalog.entries(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  primary key (entry_id, user_id)
);
create index community_stars_user on community_catalog.stars(user_id);
create table community_catalog.comments (
  id uuid primary key,
  entry_id uuid not null references community_catalog.entries(id) on delete cascade,
  author uuid not null references community_catalog.profiles(user_id) on delete cascade,
  body text not null check (community_catalog.acceptable(body, 120)),
  hidden boolean not null default false,
  created_at timestamptz not null default statement_timestamp()
);
create index community_comments_entry on community_catalog.comments(entry_id, created_at desc);
create index community_comments_author on community_catalog.comments(author, created_at desc);
create table community_catalog.blocks (
  user_id uuid references auth.users(id) on delete cascade,
  blocked_id uuid references auth.users(id) on delete cascade,
  check (user_id <> blocked_id),
  primary key (user_id, blocked_id)
);
create index community_blocks_target on community_catalog.blocks(blocked_id);
create table community_catalog.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references auth.users(id) on delete cascade,
  entry_id uuid references community_catalog.entries(id) on delete cascade,
  comment_id uuid references community_catalog.comments(id) on delete cascade,
  created_at timestamptz not null default statement_timestamp(),
  resolved_at timestamptz,
  check (num_nonnulls(entry_id, comment_id) = 1),
  unique (reporter, entry_id),
  unique (reporter, comment_id)
);

alter table community_catalog.profiles enable row level security;
alter table community_catalog.entries enable row level security;
alter table community_catalog.stars enable row level security;
alter table community_catalog.comments enable row level security;
alter table community_catalog.blocks enable row level security;
alter table community_catalog.reports enable row level security;
revoke all on all tables in schema community_catalog from public, anon, authenticated;

create function community_catalog.visible_entry(viewer uuid, item community_catalog.entries)
returns boolean language sql stable set search_path = '' as $$
  select viewer is not null and not item.hidden
    and not exists (select 1 from community_catalog.blocks where user_id = viewer and blocked_id = item.author)
    and not exists (select 1 from community_catalog.reports where reporter = viewer and entry_id = item.id)
$$;

create function community_catalog.set_nickname(viewer uuid, new_nickname text)
returns void language sql set search_path = '' as $$
  insert into community_catalog.profiles (user_id, nickname) values (viewer, btrim(new_nickname))
  on conflict (user_id) do update set nickname = excluded.nickname;
$$;

create function public.community_catalog_list(p_kind text, p_query text, p_filter text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(results)), '[]'::jsonb)
  from (
    select entry.id, entry.name, entry.muscle, entry.basis, entry.unit, entry.kcal, entry.protein, entry.carbs, entry.fat,
      profile.nickname, profile.id as author_id, entry.author = (select auth.uid()) as mine,
      (select count(*) from community_catalog.stars where entry_id = entry.id) as stars,
      exists (select 1 from community_catalog.stars where entry_id = entry.id and user_id = (select auth.uid())) as starred
    from community_catalog.entries entry
    join community_catalog.profiles profile on profile.user_id = entry.author
    where entry.kind = p_kind and community_catalog.visible_entry((select auth.uid()), entry)
      and (p_filter = 'all' or (p_filter = 'mine' and entry.author = (select auth.uid()))
        or (p_filter = 'starred' and exists (select 1 from community_catalog.stars where entry_id = entry.id and user_id = (select auth.uid()))))
      and strpos(regexp_replace(lower(entry.name || coalesce(' ' || entry.muscle, '')), '[[:space:][:punct:]]', '', 'g'),
        regexp_replace(lower(left(btrim(p_query), 80)), '[[:space:][:punct:]]', '', 'g')) > 0
    order by stars desc, entry.created_at desc, entry.id
    limit 50
  ) results
$$;

create function public.community_catalog_comments(p_entry uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(results)), '[]'::jsonb)
  from (
    select comment.id, comment.body, profile.nickname, profile.id as author_id,
      comment.author = (select auth.uid()) as mine
    from community_catalog.comments comment
    join community_catalog.entries entry on entry.id = comment.entry_id
    join community_catalog.profiles profile on profile.user_id = comment.author
    where comment.entry_id = p_entry and not comment.hidden and community_catalog.visible_entry((select auth.uid()), entry)
      and not exists (select 1 from community_catalog.blocks where user_id = (select auth.uid()) and blocked_id = comment.author)
      and not exists (select 1 from community_catalog.reports where reporter = (select auth.uid()) and comment_id = comment.id)
    order by comment.created_at desc, comment.id
    limit 50
  ) results
$$;

create function public.community_catalog_profile()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'nickname', (select nickname from community_catalog.profiles where user_id = (select auth.uid())),
    'blocked', coalesce((select jsonb_agg(jsonb_build_object('id', profile.id, 'nickname', profile.nickname) order by profile.nickname)
      from community_catalog.blocks block
      join community_catalog.profiles profile on profile.user_id = block.blocked_id
      where block.user_id = (select auth.uid())), '[]'::jsonb))
$$;

create function public.community_catalog_publish(p_id uuid, p_kind text, p_name text, p_nickname text, p_muscle text,
    p_basis numeric, p_unit text, p_kcal numeric, p_protein numeric, p_carbs numeric, p_fat numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare viewer uuid := auth.uid();
begin
  if viewer is null then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended(viewer::text, 881));
  if exists (select 1 from community_catalog.entries where id = p_id and author = viewer) then return; end if;
  if (select count(*) from community_catalog.entries where author = viewer and created_at > statement_timestamp() - interval '1 day') >= 15
    then raise exception 'catalog publish limit'; end if;
  perform community_catalog.set_nickname(viewer, p_nickname);
  insert into community_catalog.entries (id, author, kind, name, muscle, basis, unit, kcal, protein, carbs, fat)
  values (p_id, viewer, p_kind, btrim(p_name), btrim(p_muscle), p_basis, p_unit, p_kcal, p_protein, p_carbs, p_fat);
end;
$$;

create function public.community_catalog_action(p_action text, p_target uuid, p_entry uuid, p_nickname text, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare viewer uuid := auth.uid();
begin
  if viewer is null then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended(viewer::text, 881));
  if p_action = 'unstar' then
    delete from community_catalog.stars where user_id = viewer and entry_id = p_target;
  elsif p_action = 'delete_entry' then
    delete from community_catalog.entries where author = viewer and id = p_target;
  elsif p_action = 'delete_comment' then
    delete from community_catalog.comments where author = viewer and id = p_target;
  elsif p_action in ('block', 'unblock') then
    if p_action = 'block' then
      insert into community_catalog.blocks
      select viewer, user_id from community_catalog.profiles where id = p_target and viewer <> user_id
      on conflict do nothing;
    else
      delete from community_catalog.blocks where user_id = viewer
        and blocked_id = (select user_id from community_catalog.profiles where id = p_target);
    end if;
  elsif p_action in ('star', 'report_entry', 'report_comment', 'comment') then
    if not exists (select 1 from community_catalog.entries entry
      where entry.id = case when p_action in ('comment','report_comment') then p_entry else p_target end
        and community_catalog.visible_entry(viewer, entry)) then raise insufficient_privilege; end if;
    if p_action = 'star' then
      if exists (select 1 from community_catalog.entries where id = p_target and author = viewer) then return; end if;
      insert into community_catalog.stars values (p_target, viewer) on conflict do nothing;
    elsif p_action = 'report_entry' then
      insert into community_catalog.reports (reporter, entry_id) values (viewer, p_target) on conflict do nothing;
    elsif p_action = 'report_comment' then
      insert into community_catalog.reports (reporter, comment_id)
        select viewer, id from community_catalog.comments where id = p_target and entry_id = p_entry and not hidden
        on conflict do nothing;
    else
      if exists (select 1 from community_catalog.comments where id = p_target and author = viewer) then return; end if;
      if (select count(*) from community_catalog.comments where author = viewer and created_at > statement_timestamp() - interval '1 hour') >= 12
        then raise exception 'comment rate limit'; end if;
      perform community_catalog.set_nickname(viewer, p_nickname);
      insert into community_catalog.comments (id, entry_id, author, body) values (p_target, p_entry, viewer, btrim(p_body));
    end if;
  else
    raise exception 'unknown catalog action';
  end if;
end;
$$;

revoke all on function public.community_catalog_list(text, text, text),
  public.community_catalog_profile(),
  public.community_catalog_comments(uuid),
  public.community_catalog_publish(uuid, text, text, text, text, numeric, text, numeric, numeric, numeric, numeric),
  public.community_catalog_action(text, uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.community_catalog_list(text, text, text),
  public.community_catalog_profile(),
  public.community_catalog_comments(uuid),
  public.community_catalog_publish(uuid, text, text, text, text, numeric, text, numeric, numeric, numeric, numeric),
  public.community_catalog_action(text, uuid, uuid, text, text) to authenticated;

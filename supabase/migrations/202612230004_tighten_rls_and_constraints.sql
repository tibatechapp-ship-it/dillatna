-- DILLATNA remediation migration 0004
-- Hardens RLS visibility rules, referential integrity, handle_new_user() length safety,
-- text/URL constraints, FK/partial indexes, and explicit role privilege revocations.
-- Re-runnable safely on PostgreSQL 17 / Supabase.
--
-- STEP 0 (Run read-only on a Staging copy BEFORE applying constraints):
--   select deal_key, source_url from public.deals where source_url !~* '^https://[^/[:space:]]+\.[^/[:space:]]+';
--   select id, item from public.shopping_items where length(trim(item)) not between 1 and 200;
--   select id, store from public.shopping_items where length(store) > 120;
--   select id, display_name from public.profiles where length(display_name) > 100;
--   select user_id, store_identity, label from public.followed_stores
--     where length(trim(store_identity)) not between 1 and 120 or length(trim(label)) not between 1 and 120;

begin;

-- 1. Tighten RLS read policies so user_places.followed = false actually revokes visibility.
drop policy if exists "places_read_presets_or_followed" on public.places;
create policy "places_read_presets_or_followed" on public.places
for select to anon, authenticated
using (
  is_preset
  or exists (
    select 1
    from public.user_places up
    where up.place_key = places.place_key
      and up.user_id = (select auth.uid())
      and up.followed = true
  )
);

drop policy if exists "deals_read_visible_places" on public.deals;
create policy "deals_read_visible_places" on public.deals
for select to anon, authenticated
using (
  hidden = false
  and exists (
    select 1
    from public.places p
    where p.place_key = deals.place_key
      and (
        p.is_preset
        or exists (
          select 1
          from public.user_places up
          where up.place_key = p.place_key
            and up.user_id = (select auth.uid())
            and up.followed = true
        )
      )
  )
);

drop policy if exists "place_refresh_read_visible_places" on public.place_refresh;
create policy "place_refresh_read_visible_places" on public.place_refresh
for select to anon, authenticated
using (
  exists (
    select 1
    from public.places p
    where p.place_key = place_refresh.place_key
      and (
        p.is_preset
        or exists (
          select 1
          from public.user_places up
          where up.place_key = p.place_key
            and up.user_id = (select auth.uid())
            and up.followed = true
        )
      )
  )
);

-- 2. Prevent inserting favorites for hidden deals or places the user cannot access.
drop policy if exists "favorites_insert_own" on public.favorites;
create policy "favorites_insert_own" on public.favorites
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.deals d
    join public.places p on p.place_key = d.place_key
    where d.deal_key = favorites.deal_key
      and d.hidden = false
      and (
        p.is_preset
        or exists (
          select 1
          from public.user_places up
          where up.place_key = p.place_key
            and up.user_id = (select auth.uid())
            and up.followed = true
        )
      )
  )
);

-- 3. Keep handle_new_user() compatible with profiles_display_name_len (<= 100 chars)
--    so direct Auth API signups with long metadata never fail.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 100))
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 4. Clean orphan references (if any), enforce FK on profiles.my_place_key, and index it.
update public.profiles pr
set my_place_key = null
where pr.my_place_key is not null
  and not exists (
    select 1 from public.places p where p.place_key = pr.my_place_key
  );

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'fk_profiles_my_place_key'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint fk_profiles_my_place_key
      foreign key (my_place_key)
      references public.places(place_key)
      on delete set null;
  end if;
end $$;

create index if not exists idx_profiles_my_place_key
  on public.profiles (my_place_key)
  where my_place_key is not null;

-- 5. Back up any oversized display_name rows manually first (truncation is permanent):
--      select id, display_name from public.profiles where length(display_name) > 100;
do $$
declare
  truncated_count integer;
begin
  update public.profiles
  set display_name = left(display_name, 100)
  where length(display_name) > 100;
  get diagnostics truncated_count = row_count;
  if truncated_count > 0 then
    raise notice 'Migration 0004 truncated % profiles.display_name rows to 100 chars.', truncated_count;
  end if;
end $$;

-- 6. Strengthen HTTPS URL validation to require a host with a dot (blocks bare "https://").
--    Pre-check first with a clear error message if existing rows (including hidden ones) violate the rule.
do $$
declare
  bad_count integer;
begin
  select count(*) into bad_count
  from public.deals
  where source_url !~* '^https://[^/[:space:]]+\.[^/[:space:]]+';
  if bad_count > 0 then
    raise exception 'Migration 0004 aborted: % existing deals rows have invalid source_url values (hidden rows included). Fix or delete them first.', bad_count;
  end if;
end $$;

alter table public.deals drop constraint if exists deals_source_url_https;
alter table public.deals
  add constraint deals_source_url_https
  check (source_url ~* '^https://[^/[:space:]]+\.[^/[:space:]]+');

-- 7. Add text non-empty and max-length constraints to user-editable columns.
do $$
declare
  bad_count integer;
begin
  select count(*) into bad_count
  from public.shopping_items
  where length(trim(item)) not between 1 and 200 or length(store) > 120;
  if bad_count > 0 then
    raise exception 'Migration 0004 aborted: % existing shopping_items rows violate length constraints.', bad_count;
  end if;

  select count(*) into bad_count
  from public.followed_stores
  where length(trim(store_identity)) not between 1 and 120 or length(trim(label)) not between 1 and 120;
  if bad_count > 0 then
    raise exception 'Migration 0004 aborted: % existing followed_stores rows violate length constraints.', bad_count;
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'shopping_items_item_len'
      and conrelid = 'public.shopping_items'::regclass
  ) then
    alter table public.shopping_items
      add constraint shopping_items_item_len
      check (length(trim(item)) between 1 and 200);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'shopping_items_store_len'
      and conrelid = 'public.shopping_items'::regclass
  ) then
    alter table public.shopping_items
      add constraint shopping_items_store_len
      check (length(store) <= 120);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_display_name_len'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_display_name_len
      check (length(display_name) <= 100);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'followed_stores_identity_len'
      and conrelid = 'public.followed_stores'::regclass
  ) then
    alter table public.followed_stores
      add constraint followed_stores_identity_len
      check (length(trim(store_identity)) between 1 and 120);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'followed_stores_label_len'
      and conrelid = 'public.followed_stores'::regclass
  ) then
    alter table public.followed_stores
      add constraint followed_stores_label_len
      check (length(trim(label)) between 1 and 120);
  end if;
end $$;

-- 8. Partial index matching the client query: where hidden = false order by fetched_at desc limit 100.
create index if not exists idx_deals_visible_fetched_at
  on public.deals (fetched_at desc)
  where hidden = false;

-- 9. Defense-in-depth: explicitly revoke client write/log privileges regardless of project defaults.
revoke all on table public.refresh_log from anon, authenticated;
revoke insert, update, delete on table public.deals from anon, authenticated;
revoke insert, update, delete on table public.places from anon, authenticated;
revoke insert, update, delete on table public.place_refresh from anon, authenticated;

commit;

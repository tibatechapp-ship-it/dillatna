\set ON_ERROR_STOP on

-- Expanded RLS, privilege, visibility, trigger truncation, and constraint test suite.
-- Runs only against dillatna_fresh_install after security-hardening.sql applies 0001..0004.
grant usage on schema public, auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant select on public.places, public.deals, public.profiles,
  public.favorites, public.followed_stores, public.shopping_items
to anon, authenticated;
-- NOTE: user_places is deliberately NOT granted here. Migration 0008 provides the
-- SELECT required by the places/deals policy subqueries; keeping it out of this
-- fixture turns the grant into a real regression guard for that migration.
-- Mirror migration 0007: clients may read place_refresh freshness columns only.
grant select (place_key, last_attempt_at, last_ok_at, deal_count)
  on public.place_refresh to anon, authenticated;
grant update (display_name, my_place_key) on public.profiles to authenticated;
grant insert, update, delete on public.user_places,
  public.favorites, public.followed_stores, public.shopping_items
to authenticated;
grant usage, select on all sequences in schema public to authenticated;

insert into auth.users(id, raw_user_meta_data) values
 ('00000000-0000-4000-8000-0000000000a1', '{"display_name":"User A"}'),
 ('00000000-0000-4000-8000-0000000000b2', '{"display_name":"User B"}')
on conflict do nothing;

-- Verify handle_new_user() truncates long display_name safely instead of failing signup.
insert into auth.users(id, raw_user_meta_data)
values (
  '00000000-0000-4000-8000-0000000000c3',
  jsonb_build_object('display_name', repeat('أ', 150))
)
on conflict do nothing;

do $$
begin
  if (select length(display_name) from public.profiles where id = '00000000-0000-4000-8000-0000000000c3') <> 100 then
    raise exception 'handle_new_user did not truncate oversized display_name to 100 chars';
  end if;
end;
$$;

insert into public.places(place_key,country,city,label,is_preset) values
 ('rls-test-place','SA','Dammam','RLS Preset Place',true),
 ('rls-private-place','SA','Abha','RLS Non-Preset Place',false)
on conflict do nothing;

insert into public.deals(deal_key,store,title,place_key,category,source_url,source_name,hidden) values
 ('rls-test-deal','Test Store','Visible Preset Deal','rls-test-place','other','https://example.test/deal','CI',false),
 ('rls-hidden-deal','Test Store','Hidden Deal','rls-test-place','other','https://example.test/hidden','CI',true),
 ('rls-private-place-deal','Test Store','Non-Preset Place Deal','rls-private-place','other','https://example.test/private','CI',false)
on conflict do nothing;

insert into public.refresh_log(place_key,ok,deal_count,error)
values ('rls-test-place',true,1,'');

insert into public.favorites(user_id,deal_key)
values ('00000000-0000-4000-8000-0000000000b2','rls-test-deal')
on conflict do nothing;

insert into public.followed_stores(user_id,store_identity,label) values
 ('00000000-0000-4000-8000-0000000000a1','store-a','Store A'),
 ('00000000-0000-4000-8000-0000000000b2','store-b','Store B')
on conflict do nothing;

insert into public.shopping_items(user_id,item) values
 ('00000000-0000-4000-8000-0000000000a1','User A private item'),
 ('00000000-0000-4000-8000-0000000000b2','User B private item');

insert into public.user_places(user_id,place_key,followed) values
 ('00000000-0000-4000-8000-0000000000a1','rls-private-place',true),
 ('00000000-0000-4000-8000-0000000000b2','rls-test-place',true)
on conflict do nothing;

-- 1. Verify database-level constraints reject malformed data.
do $$
begin
  begin
    insert into public.deals(deal_key,store,title,place_key,category,source_url,source_name)
    values ('bad-url-deal','Test','Bad URL','rls-test-place','other','https://','CI');
    raise exception 'Constraint allowed bare https:// URL';
  exception when check_violation then
    null;
  end;

  begin
    insert into public.shopping_items(user_id,item)
    values ('00000000-0000-4000-8000-0000000000a1','   ');
    raise exception 'Constraint allowed whitespace-only shopping item';
  exception when check_violation then
    null;
  end;
end;
$$;

-- 2. Verify anonymous (anon) role isolation and read-only catalog scope.
set role anon;
select set_config('request.jwt.claim.sub','',false);
do $$
begin
  -- Migration 0008 + RLS: the app's cities query (preset places) must work for anon.
  if not exists(select 1 from public.places where place_key='rls-test-place') then
    raise exception 'anon cannot read preset place - cities load would fail';
  end if;
  -- ...while user_places rows stay invisible (no anon SELECT policy => default deny).
  if exists(select 1 from public.user_places) then
    raise exception 'anon can read user_places rows';
  end if;
  if not exists(select 1 from public.deals where deal_key='rls-test-deal') then
    raise exception 'anon cannot read visible preset deal';
  end if;
  if exists(select 1 from public.deals where deal_key='rls-hidden-deal') then
    raise exception 'anon can read hidden deal';
  end if;
  if exists(select 1 from public.deals where deal_key='rls-private-place-deal') then
    raise exception 'anon can read non-preset place deal';
  end if;
  if exists(select 1 from public.favorites) then
    raise exception 'anon can read favorites';
  end if;
  if exists(select 1 from public.shopping_items) then
    raise exception 'anon can read shopping_items';
  end if;
  if exists(select 1 from public.followed_stores) then
    raise exception 'anon can read followed_stores';
  end if;
  if exists(select 1 from public.profiles) then
    raise exception 'anon can read profiles';
  end if;
  begin
    perform 1 from public.refresh_log;
    raise exception 'anon can read refresh_log';
  exception when insufficient_privilege then
    null;
  end;
  -- Allowed place_refresh freshness columns remain readable...
  begin
    perform 1 from public.place_refresh limit 1;
  exception when insufficient_privilege then
    raise exception 'anon lost access to allowed place_refresh columns';
  end;
  -- ...but the server-side last_error column must stay internal.
  begin
    perform (select last_error from public.place_refresh limit 1);
    raise exception 'anon can read place_refresh.last_error';
  exception when insufficient_privilege then
    null;
  end;
  begin
    insert into public.deals(deal_key,store,title,place_key,category,source_url,source_name)
    values ('anon-hack','Hack','Hack','rls-test-place','other','https://example.test/x','CI');
    raise exception 'anon could insert into deals';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;
reset role;

-- 3. Verify User A isolation, followed=true enforcement, and forbidden catalog writes.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-0000000000a1',false);
do $$
begin
  if exists(select 1 from public.favorites where user_id='00000000-0000-4000-8000-0000000000b2') then
    raise exception 'User A can read User B favorites';
  end if;
  if exists(select 1 from public.shopping_items where user_id='00000000-0000-4000-8000-0000000000b2') then
    raise exception 'User A can read User B shopping items';
  end if;
  if exists(select 1 from public.followed_stores where user_id='00000000-0000-4000-8000-0000000000b2') then
    raise exception 'User A can read User B followed_stores';
  end if;
  if exists(select 1 from public.user_places where user_id='00000000-0000-4000-8000-0000000000b2') then
    raise exception 'User A can read User B followed places';
  end if;
  if exists(select 1 from public.profiles where id='00000000-0000-4000-8000-0000000000b2') then
    raise exception 'User A can read User B profile';
  end if;
  update public.profiles set display_name='User A Updated'
  where id='00000000-0000-4000-8000-0000000000a1';
  if not exists(select 1 from public.profiles where id='00000000-0000-4000-8000-0000000000a1' and display_name='User A Updated') then
    raise exception 'User A cannot update own display_name';
  end if;
  update public.profiles set display_name='forged'
  where id='00000000-0000-4000-8000-0000000000b2';
  if found then
    raise exception 'User A updated User B profile';
  end if;
  begin
    update public.profiles set id='00000000-0000-4000-8000-0000000000b2'
    where id='00000000-0000-4000-8000-0000000000a1';
    raise exception 'User A could update protected profile id';
  exception when insufficient_privilege then
    null;
  end;
  begin
    update public.profiles set created_at=now()
    where id='00000000-0000-4000-8000-0000000000a1';
    raise exception 'User A could update protected profile created_at';
  exception when insufficient_privilege then
    null;
  end;
  if exists(select 1 from public.deals where deal_key='rls-hidden-deal') then
    raise exception 'User A can read hidden deal';
  end if;
  if not exists(select 1 from public.deals where deal_key='rls-private-place-deal') then
    raise exception 'User A cannot read deal from followed non-preset place';
  end if;
  begin
    perform 1 from public.refresh_log;
    raise exception 'authenticated user can read refresh_log';
  exception when insufficient_privilege then
    null;
  end;
  begin
    insert into public.places(place_key,country,city,label,is_preset)
    values ('forged-place','SA','Test','Forged',true);
    raise exception 'authenticated user could insert into places';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

-- Setting followed = false must immediately hide the non-preset place and its deals.
update public.user_places
set followed = false
where user_id='00000000-0000-4000-8000-0000000000a1'
  and place_key='rls-private-place';

do $$
begin
  if exists(select 1 from public.deals where deal_key='rls-private-place-deal') then
    raise exception 'RLS leaked deal after user_places.followed was set to false';
  end if;
  if exists(select 1 from public.places where place_key='rls-private-place') then
    raise exception 'RLS leaked place after user_places.followed was set to false';
  end if;
  begin
    insert into public.favorites(user_id,deal_key)
    values ('00000000-0000-4000-8000-0000000000a1','rls-hidden-deal');
    raise exception 'RLS allowed favoriting a hidden deal';
  exception when insufficient_privilege then
    null;
  end;
  begin
    insert into public.favorites(user_id,deal_key)
    values ('00000000-0000-4000-8000-0000000000a1','rls-private-place-deal');
    raise exception 'RLS allowed favoriting a deal from an unfollowed place';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

insert into public.favorites(user_id,deal_key)
values ('00000000-0000-4000-8000-0000000000a1','rls-test-deal');

-- WITH CHECK must reject attempts to forge owner or transfer ownership.
do $$
begin
  begin
    insert into public.favorites(user_id,deal_key)
    values ('00000000-0000-4000-8000-0000000000b2','rls-test-deal');
    raise exception 'RLS allowed User A to insert a favorite for User B';
  exception when insufficient_privilege then
    null;
  end;
  begin
    insert into public.shopping_items(user_id,item)
    values ('00000000-0000-4000-8000-0000000000b2','forged owner');
    raise exception 'RLS allowed User A to insert a shopping item for User B';
  exception when insufficient_privilege then
    null;
  end;
  begin
    update public.shopping_items
      set user_id='00000000-0000-4000-8000-0000000000b2'
      where user_id='00000000-0000-4000-8000-0000000000a1';
    if found then
      raise exception 'RLS allowed User A to transfer ownership to User B';
    end if;
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

-- 4. Verify User B sees only own rows after switching JWT subject.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-0000000000b2',false);
do $$
begin
  if not exists(select 1 from public.favorites where user_id='00000000-0000-4000-8000-0000000000b2') then
    raise exception 'User B cannot read own favorite';
  end if;
  if exists(select 1 from public.favorites where user_id='00000000-0000-4000-8000-0000000000a1') then
    raise exception 'User B can read User A favorite';
  end if;
  if exists(select 1 from public.followed_stores where user_id='00000000-0000-4000-8000-0000000000a1') then
    raise exception 'User B can read User A followed_stores';
  end if;
end;
$$;
reset role;
select 'expanded RLS, anon, visibility, trigger, and constraint tests passed' as result;

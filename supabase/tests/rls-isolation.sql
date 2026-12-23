 \set ON_ERROR_STOP on

-- Two-user RLS isolation tests. Runs only against the ephemeral PostgreSQL
-- database created by database-security.yml, never against hosted production.
grant usage on schema public, auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant select on public.places, public.deals, public.profiles,
  public.user_places, public.favorites, public.followed_stores,
  public.shopping_items, public.place_refresh, public.refresh_log
to anon, authenticated;
grant insert, update, delete on public.profiles, public.user_places,
  public.favorites, public.followed_stores, public.shopping_items
to authenticated;
grant usage, select on all sequences in schema public to authenticated;

insert into auth.users(id, raw_user_meta_data) values
 ('00000000-0000-4000-8000-0000000000a1', '{"display_name":"User A"}'),
 ('00000000-0000-4000-8000-0000000000b2', '{"display_name":"User B"}')
on conflict do nothing;

insert into public.places(place_key,country,city,label,is_preset)
values ('rls-test-place','SA','Dammam','RLS Test',true)
on conflict do nothing;

insert into public.deals(deal_key,store,title,place_key,category,source_url,source_name)
values ('rls-test-deal','Test Store','Test Deal','rls-test-place','other','https://example.test/deal','CI')
on conflict do nothing;

insert into public.favorites(user_id,deal_key)
values ('00000000-0000-4000-8000-0000000000b2','rls-test-deal')
on conflict do nothing;

insert into public.shopping_items(user_id,item) values
 ('00000000-0000-4000-8000-0000000000a1','User A private item'),
 ('00000000-0000-4000-8000-0000000000b2','User B private item');

insert into public.user_places(user_id,place_key)
values ('00000000-0000-4000-8000-0000000000b2','rls-test-place')
on conflict do nothing;

-- User A can see own rows, but cannot see User B rows.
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
  if exists(select 1 from public.user_places where user_id='00000000-0000-4000-8000-0000000000b2') then
    raise exception 'User A can read User B followed places';
  end if;
  if exists(select 1 from public.profiles where id='00000000-0000-4000-8000-0000000000b2') then
    raise exception 'User A can read User B profile';
  end if;
end;
$$;

insert into public.favorites(user_id,deal_key)
values ('00000000-0000-4000-8000-0000000000a1','rls-test-deal');

do $$
begin
  if not exists(select 1 from public.favorites where user_id='00000000-0000-4000-8000-0000000000a1') then
    raise exception 'User A cannot read own favorite';
  end if;
end;
$$;

-- WITH CHECK must reject attempts to write a row owned by User B.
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
end;
$$;

-- User B sees its own rows and not User A's rows after switching JWT subject.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-0000000000b2',false);
do $$
begin
  if not exists(select 1 from public.favorites where user_id='00000000-0000-4000-8000-0000000000b2') then
    raise exception 'User B cannot read own favorite';
  end if;
  if exists(select 1 from public.favorites where user_id='00000000-0000-4000-8000-0000000000a1') then
    raise exception 'User B can read User A favorite';
  end if;
end;
$$;

reset role;
select 'two-user RLS isolation tests passed' as result;

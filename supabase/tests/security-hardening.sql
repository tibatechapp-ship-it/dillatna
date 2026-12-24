\set ON_ERROR_STOP on

-- Minimal Supabase-compatible PostgreSQL fixture for migration verification.
-- This runs only in an ephemeral PostgreSQL 17 CI service, never in production.
create role anon nologin;
create role authenticated nologin;

create schema auth;
create table auth.users (
  id uuid primary key,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);

create function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

\ir ../migrations/20261223015528_initial_dillatna_schema.sql

-- Reproduce the additional event-trigger helper observed in the hosted project.
-- It is deliberately retained to verify that revoking client EXECUTE does not
-- remove or disable the PostgreSQL DDL event trigger.
create or replace function public.rls_auto_enable()
returns event_trigger
language plpgsql
security definer
set search_path = 'pg_catalog'
as $$
declare
  cmd record;
begin
  for cmd in
    select *
    from pg_catalog.pg_event_trigger_ddl_commands()
    where command_tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      and object_type in ('table', 'partitioned table')
  loop
    if cmd.schema_name = 'public' then
      execute pg_catalog.format(
        'alter table if exists %s enable row level security',
        cmd.object_identity
      );
    end if;
  end loop;
end;
$$;

create event trigger ensure_rls
on ddl_command_end
execute function public.rls_auto_enable();

\ir ../migrations/20261223120008_harden_public_function_privileges.sql
\ir ../migrations/20261223120019_index_foreign_keys.sql
\ir ../migrations/20261223120032_tighten_rls_and_constraints.sql
\ir ../migrations/20261223120113_least_privilege_api_grants.sql
\ir ../migrations/20261224120001_restrict_profile_column_updates.sql
\ir ../migrations/20261224120002_limit_place_refresh_columns.sql
\ir ../migrations/20261224123000_grant_user_places_select_for_public_place_rls.sql
\ir ../migrations/20261224130000_seed_preset_places_and_preview_deals.sql

-- Verify client roles no longer have direct EXECUTE, including inherited PUBLIC.
do $$
declare
  fn regprocedure;
begin
  foreach fn in array array[
    'public.handle_new_user()'::regprocedure,
    'public.rls_auto_enable()'::regprocedure,
    'public.set_updated_at()'::regprocedure
  ]
  loop
    if has_function_privilege('anon', fn, 'EXECUTE') then
      raise exception 'anon still has EXECUTE on %', fn;
    end if;
    if has_function_privilege('authenticated', fn, 'EXECUTE') then
      raise exception 'authenticated still has EXECUTE on %', fn;
    end if;
    if exists (
      select 1
      from pg_catalog.pg_proc p,
           lateral pg_catalog.aclexplode(
             coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))
           ) acl
      where p.oid = fn
        and acl.grantee = 0
        and acl.privilege_type = 'EXECUTE'
    ) then
      raise exception 'PUBLIC still has EXECUTE on %', fn;
    end if;
  end loop;
end;
$$;

-- Verify the privileged helper search paths are pinned.
do $$
begin
  if not (
    select coalesce(proconfig, array[]::text[]) @> array['search_path=""']
    from pg_catalog.pg_proc
    where oid = 'public.handle_new_user()'::regprocedure
  ) then
    raise exception 'handle_new_user search_path is not pinned to empty';
  end if;
  if not (
    select coalesce(proconfig, array[]::text[]) @> array['search_path=pg_catalog']
    from pg_catalog.pg_proc
    where oid = 'public.rls_auto_enable()'::regprocedure
  ) then
    raise exception 'rls_auto_enable search_path is not pinned to pg_catalog';
  end if;
  if not (
    select coalesce(proconfig, array[]::text[]) @> array['search_path=""']
    from pg_catalog.pg_proc
    where oid = 'public.set_updated_at()'::regprocedure
  ) then
    raise exception 'set_updated_at search_path is not pinned to empty';
  end if;
end;
$$;

-- Verify Auth user creation still invokes the trigger after EXECUTE is revoked.
insert into auth.users (id, raw_user_meta_data)
values (
  '00000000-0000-4000-8000-000000000001',
  '{"display_name":"Trigger CI"}'::jsonb
);

do $$
begin
  if not exists (
    select 1 from public.profiles
    where id = '00000000-0000-4000-8000-000000000001'
      and display_name = 'Trigger CI'
  ) then
    raise exception 'handle_new_user trigger did not create the profile';
  end if;
end;
$$;

-- Verify updated_at trigger still fires after EXECUTE is revoked.
update public.profiles
set updated_at = '2000-01-01 00:00:00+00'
where id = '00000000-0000-4000-8000-000000000001';

do $$
begin
  if not exists (
    select 1 from public.profiles
    where id = '00000000-0000-4000-8000-000000000001'
      and updated_at > '2000-01-01 00:00:00+00'::timestamptz
  ) then
    raise exception 'set_updated_at trigger did not update timestamp';
  end if;
end;
$$;

-- Verify the retained event trigger still auto-enables RLS on new public tables.
create table public.__rls_hardening_probe (id integer);
do $$
begin
  if not (
    select relrowsecurity
    from pg_catalog.pg_class
    where oid = 'public.__rls_hardening_probe'::regclass
  ) then
    raise exception 'ensure_rls event trigger did not enable RLS';
  end if;
end;
$$;

-- Verify the foreign-key and partial indexes introduced by migrations 003 and 004 exist.
do $$
declare
  index_name text;
begin
  foreach index_name in array array[
    'idx_favorites_deal_key',
    'idx_refresh_log_place_key',
    'idx_shopping_items_deal_key',
    'idx_user_places_place_key',
    'idx_profiles_my_place_key',
    'idx_deals_visible_fetched_at'
  ]
  loop
    if pg_catalog.to_regclass('public.' || index_name) is null then
      raise exception 'expected index public.% is missing', index_name;
    end if;
  end loop;
end;
$$;

do $assert$
begin
  if has_table_privilege('anon','public.profiles','SELECT') or has_table_privilege('anon','public.favorites','SELECT') or has_table_privilege('anon','public.refresh_log','SELECT') then raise exception 'anon has unexpected private table access'; end if;
  if not has_table_privilege('authenticated','public.profiles','SELECT') then raise exception 'authenticated cannot read own profile'; end if;
  if has_table_privilege('authenticated','public.profiles','INSERT')
     or has_table_privilege('authenticated','public.profiles','DELETE')
     or has_table_privilege('authenticated','public.profiles','UPDATE') then
    raise exception 'profiles unexpectedly has table-level write grants';
  end if;
  if not has_column_privilege('authenticated','public.profiles','display_name','UPDATE')
     or not has_column_privilege('authenticated','public.profiles','my_place_key','UPDATE') then
    raise exception 'editable profile columns are not updateable';
  end if;
  if has_column_privilege('authenticated','public.profiles','id','UPDATE')
     or has_column_privilege('authenticated','public.profiles','created_at','UPDATE')
     or has_column_privilege('authenticated','public.profiles','updated_at','UPDATE') then
    raise exception 'protected profile columns are updateable';
  end if;
  if has_table_privilege('authenticated','public.deals','INSERT') or has_table_privilege('authenticated','public.deals','TRUNCATE') or has_table_privilege('authenticated','public.deals','TRIGGER') then raise exception 'authenticated has unexpected deals privileges'; end if;
  if has_table_privilege('anon','public.place_refresh','SELECT')
     or has_table_privilege('authenticated','public.place_refresh','SELECT') then
    raise exception 'place_refresh still has table-level SELECT for client roles';
  end if;
  if not has_column_privilege('anon','public.place_refresh','deal_count','SELECT')
     or not has_column_privilege('authenticated','public.place_refresh','last_ok_at','SELECT') then
    raise exception 'place_refresh freshness columns are not readable by client roles';
  end if;
  if has_column_privilege('anon','public.place_refresh','last_error','SELECT')
     or has_column_privilege('authenticated','public.place_refresh','last_error','SELECT') then
    raise exception 'place_refresh.last_error is readable by client roles';
  end if;
  -- Migration 0008: policy subqueries on user_places require SELECT for both client
  -- roles or every places/deals read fails with permission denied.
  if not has_table_privilege('anon','public.user_places','SELECT')
     or not has_table_privilege('authenticated','public.user_places','SELECT') then
    raise exception 'user_places SELECT missing for public RLS policy subqueries';
  end if;
end;
$assert$;
select 'existing-database security migration tests passed';

-- Verify the clean-install path where the optional hosted-project event helper
-- does not exist. Roles are cluster-wide and were created in the first database.
create database dillatna_fresh_install;
\connect dillatna_fresh_install

create schema auth;
create table auth.users (
  id uuid primary key,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);

create function auth.uid()
returns uuid
language sql
stable
as $auth_uid$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$auth_uid$;

\ir ../migrations/20261223015528_initial_dillatna_schema.sql
\ir ../migrations/20261223120008_harden_public_function_privileges.sql
\ir ../migrations/20261223120019_index_foreign_keys.sql
\ir ../migrations/20261223120032_tighten_rls_and_constraints.sql
\ir ../migrations/20261223120113_least_privilege_api_grants.sql
\ir ../migrations/20261224120001_restrict_profile_column_updates.sql
\ir ../migrations/20261224120002_limit_place_refresh_columns.sql
\ir ../migrations/20261224123000_grant_user_places_select_for_public_place_rls.sql
\ir ../migrations/20261224130000_seed_preset_places_and_preview_deals.sql

do $assert$
begin
  if pg_catalog.to_regprocedure('public.rls_auto_enable()') is not null then
    raise exception 'fresh install unexpectedly contains rls_auto_enable()';
  end if;
  if has_function_privilege('anon', 'public.handle_new_user()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.handle_new_user()', 'EXECUTE') then
    raise exception 'client role can execute handle_new_user() on fresh install';
  end if;
  if has_function_privilege('anon', 'public.set_updated_at()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.set_updated_at()', 'EXECUTE') then
    raise exception 'client role can execute set_updated_at() on fresh install';
  end if;
  if not (
    select coalesce(proconfig, array[]::text[]) @> array['search_path=""']
    from pg_catalog.pg_proc
    where oid = 'public.handle_new_user()'::regprocedure
  ) then
    raise exception 'fresh handle_new_user search_path is not pinned';
  end if;
  if not (
    select coalesce(proconfig, array[]::text[]) @> array['search_path=""']
    from pg_catalog.pg_proc
    where oid = 'public.set_updated_at()'::regprocedure
  ) then
    raise exception 'fresh set_updated_at search_path is not pinned';
  end if;
  if has_table_privilege('anon','public.place_refresh','SELECT')
     or has_column_privilege('anon','public.place_refresh','last_error','SELECT') then
    raise exception 'fresh install exposes place_refresh.last_error or table-level SELECT to anon';
  end if;
  if not has_table_privilege('anon','public.user_places','SELECT') then
    raise exception 'fresh install missing user_places SELECT required by place policies';
  end if;
end;
$assert$;

insert into auth.users (id, raw_user_meta_data)
values (
  '00000000-0000-4000-8000-000000000002',
  '{"display_name":"Fresh Install CI"}'::jsonb
);

do $assert$
begin
  if not exists (
    select 1 from public.profiles
    where id = '00000000-0000-4000-8000-000000000002'
      and display_name = 'Fresh Install CI'
  ) then
    raise exception 'fresh-install handle_new_user trigger did not create profile';
  end if;
end;
$assert$;

update public.profiles
set updated_at = '2000-01-01 00:00:00+00'
where id = '00000000-0000-4000-8000-000000000002';

do $assert$
begin
  if not exists (
    select 1 from public.profiles
    where id = '00000000-0000-4000-8000-000000000002'
      and updated_at > '2000-01-01 00:00:00+00'::timestamptz
  ) then
    raise exception 'fresh-install set_updated_at trigger did not update timestamp';
  end if;
end;
$assert$;

create table public.__default_acl_probe (id integer);
do $assert$
begin
  if has_table_privilege('anon','public.__default_acl_probe','SELECT') or has_table_privilege('authenticated','public.__default_acl_probe','INSERT') then raise exception 'future postgres-owned table inherited client privileges'; end if;
end;
$assert$;
select 'fresh-install security migration tests passed';

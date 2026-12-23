-- DILLATNA security hardening for internal PostgreSQL trigger helpers.
-- These functions are invoked by PostgreSQL triggers, not through client RPC.
-- Remove default PUBLIC and client-role EXECUTE privileges.

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- rls_auto_enable exists in the current hosted project but is not created by the
-- clean-install schema migration. Keep this hardening migration replayable on a
-- fresh database while still revoking access wherever the helper is installed.
do $$
begin
  if pg_catalog.to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end
$$;

revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- Pin the trigger helper's search_path to avoid object-shadowing.
alter function public.set_updated_at() set search_path = '';

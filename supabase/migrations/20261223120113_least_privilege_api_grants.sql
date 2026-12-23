-- DILLATNA least-privilege grants and default privileges.
-- Mirrors the verified live Supabase ACL state. RLS policies remain the row-level
-- authorization layer; these grants define which operations client roles may attempt.

begin;
revoke all privileges on all tables in schema public from anon, authenticated;
grant select on table public.deals, public.places, public.place_refresh to anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.user_places to authenticated;
grant select, insert, delete on table public.favorites to authenticated;
grant select, insert, delete on table public.followed_stores to authenticated;
grant select, insert, update, delete on table public.shopping_items to authenticated;
revoke all privileges on table public.refresh_log from anon, authenticated;
revoke all privileges on all sequences in schema public from anon, authenticated;
alter default privileges for role postgres in schema public revoke all privileges on tables from anon, authenticated;
alter default privileges for role supabase_admin in schema public revoke all privileges on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all privileges on sequences from anon, authenticated;
alter default privileges for role supabase_admin in schema public revoke all privileges on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges for role supabase_admin in schema public revoke execute on functions from public, anon, authenticated;
commit;

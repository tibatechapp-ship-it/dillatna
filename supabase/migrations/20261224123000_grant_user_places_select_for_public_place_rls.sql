-- The public places/deals SELECT policies query user_places in EXISTS subqueries.
-- PostgreSQL checks table privileges even when RLS would filter anon rows.
-- Grant SELECT so policy evaluation can run; user_places RLS still exposes only
-- the authenticated user's own rows (anon has no applicable SELECT policy).
begin;
grant select on table public.user_places to anon, authenticated;
commit;

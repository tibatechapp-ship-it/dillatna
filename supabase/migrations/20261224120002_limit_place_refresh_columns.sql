-- Restrict place_refresh reads to the client-relevant columns only (migration 0007).
-- last_error carries server-side ingestion diagnostics and must stay internal;
-- clients keep access to the freshness fields they actually display.
-- Follows the same column-level least-privilege pattern as 20261224120001.
begin;
revoke select on table public.place_refresh from anon, authenticated;
grant select (place_key, last_attempt_at, last_ok_at, deal_count)
  on table public.place_refresh to anon, authenticated;
commit;

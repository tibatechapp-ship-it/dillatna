-- Add indexes for foreign-key columns flagged by the Supabase performance advisor.
-- This migration is intentionally committed to the review branch only.
-- It is not applied to the live database as part of this change.

create index if not exists idx_favorites_deal_key
  on public.favorites (deal_key);

create index if not exists idx_refresh_log_place_key
  on public.refresh_log (place_key);

create index if not exists idx_shopping_items_deal_key
  on public.shopping_items (deal_key);

create index if not exists idx_user_places_place_key
  on public.user_places (place_key);

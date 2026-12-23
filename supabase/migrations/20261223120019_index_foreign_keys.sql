-- Add indexes for foreign-key columns flagged by the Supabase performance advisor.
-- This migration mirrors the foreign-key indexes already applied to the hosted Supabase project.

create index if not exists idx_favorites_deal_key
  on public.favorites (deal_key);

create index if not exists idx_refresh_log_place_key
  on public.refresh_log (place_key);

create index if not exists idx_shopping_items_deal_key
  on public.shopping_items (deal_key);

create index if not exists idx_user_places_place_key
  on public.user_places (place_key);

# Data model and security mapping

This document compares the supplied source snapshot's Drizzle/SQLite model with the currently applied Supabase schema.

| Original Muse/SQLite model | Supabase model | Notes |
|---|---|---|
| `userPrefs` | `profiles` | `userKey` must become the Auth UUID; `myPlaceKey` maps to `my_place_key`. |
| `places` | `places` | Original global `followed` and `preset` flags were separated into per-user `user_places` and `is_preset`. |
| `userPlaces` | `user_places` | Supabase uses UUID `user_id` with FK to `auth.users`. |
| `deals` | `deals` | Most catalog fields map; `flyerBlobKey` maps conceptually to `flyer_storage_path`, but Storage upload/read logic is not implemented yet. |
| `favorites` | `favorites` | Original `userKey` text must be mapped to UUID `user_id`; never map the old shared `owner` sentinel to a real user. |
| `followedStores` | `followed_stores` | Per-user UUID ownership required. |
| `shoppingItems` | `shopping_items` | User UUID, price, quantity, store, and optional deal key are represented. |
| `placeRefresh` | `place_refresh` | Server-only write path required. |
| `refreshLog` | `refresh_log` | Client roles intentionally have no read policy; server-only operational access. |

## Important schema differences and open questions

1. Original SQLite `places.followed` is a global flag; Supabase's `user_places` is per-user. Migration code must preserve the intended preset-vs-user selection semantics without leaking one user's custom places to another.
2. Original `favorites.user_key` was text and defaulted to `owner`; the new schema uses `auth.users(id)`. Historical rows cannot be safely assigned to users without an explicit ownership mapping.
3. Original `deals.flyer_blob_key` referred to platform-owned blob storage. Supabase has `flyer_storage_path`, but the Storage bucket and policies are not created in this schema.
4. Original actions rely on Muse viewer identity and privileged server APIs. RLS alone does not replace server-side authorization for admin/ingestion workflows.
5. The supplied source's profile, admin, refresh, and flyer-page behaviors need an action-by-action contract before implementation.

## Current database verification

The Supabase migration has been applied and the project reports `ACTIVE_HEALTHY`. The nine public tables were enumerated with verbose metadata and all nine reported RLS enabled. This verifies table creation and RLS activation, not the correctness of every end-user policy or application workflow.

## Security constraints

- Browser: publishable/anon key only.
- Server-side only: service-role/secret keys, ingestion credentials, search and inference provider keys.
- User-owned writes: ownership must be enforced by RLS using `auth.uid()`.
- Admin and refresh: explicit server-side authorization; never trust client-supplied owner flags.
- Test with at least two users and prove that cross-user reads/writes are denied.

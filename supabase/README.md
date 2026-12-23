# DILLATNA database

PostgreSQL schema for DILLATNA, managed with Supabase.

## Contents

- `migrations/202612230001_initial_schema.sql`: initial schema, indexes, Auth profile trigger, and Row Level Security policies.
- Tables: `profiles`, `places`, `user_places`, `deals`, `favorites`, `followed_stores`, `shopping_items`, `place_refresh`, and `refresh_log`.

## Apply

1. Create a Supabase project in the intended organization and region.
2. Install the Supabase CLI and authenticate.
3. Link this repository's project: `supabase link --project-ref <project-ref>`.
4. Review the migration, then run `supabase db push`.
5. Configure server-side secrets in the deployment environment. Never commit the service-role key.
6. Create the private Storage bucket for offer flyers and restrict access through server-side signed URLs.

## Security notes

- User-owned data is scoped to `auth.uid()` by RLS.
- Public clients can read only visible deals in preset or personally followed places.
- Deal ingestion, refresh operations, place catalog administration, and refresh logs are intentionally server-only.
- Configure an administrator using Supabase Auth `app_metadata` and enforce admin checks in trusted server code. Do not use user-editable `user_metadata` for roles.
- The legacy SQLite/Muse identity model is not interchangeable with Supabase Auth UUIDs; any data migration requires an explicit mapping and reviewed import plan.

## Status

Schema authored for review. It has not yet been applied to a live Supabase project.

# DILLATNA database

PostgreSQL schema for DILLATNA, managed with Supabase.

## Contents

- `migrations/20261223015528_initial_dillatna_schema.sql`: nine-table schema, indexes, Auth profile trigger, and initial RLS policies.
- `migrations/20261223120008_harden_public_function_privileges.sql`: restricts direct client execution of internal trigger helpers.
- `migrations/20261223120019_index_foreign_keys.sql`: indexes foreign-key columns.
- `migrations/20261223120032_tighten_rls_and_constraints.sql`: tightens visibility rules, ownership constraints, validation, and indexes.
- `migrations/20261223120113_least_privilege_api_grants.sql`: aligns client table grants and PostgreSQL-owner default privileges with the hosted project.
- `migrations/20261224120001_restrict_profile_column_updates.sql` (0006): profile writes restricted to `display_name` and `my_place_key`.
- `migrations/20261224120002_limit_place_refresh_columns.sql` (0007): client reads on `place_refresh` limited to freshness columns; `last_error` stays internal.
- `migrations/20261224123000_grant_user_places_select_for_public_place_rls.sql` (0008): grants `SELECT` on `user_places` so RLS-policy subqueries work for `anon` (row isolation is unchanged).
- `migrations/20261224130000_seed_preset_places_and_preview_deals.sql` (0009): seeds 8 preset cities and 10 clearly-labeled preview deals.
- `apply-p0-now.sql`: idempotent one-shot script that applies 0006 + 0007 + 0009 to the hosted project from the SQL Editor.
- `seed_real_deals_template.sql`: commented template for entering real deals with the required constraint rules.
- Tables: `profiles`, `places`, `user_places`, `deals`, `favorites`, `followed_stores`, `shopping_items`, `place_refresh`, and `refresh_log`.

## Apply

1. Install the Supabase CLI and authenticate.
2. Link this repository using `supabase link --project-ref <project-ref>`.
3. Compare local and remote history with `supabase migration list`.
4. Review the migration plan before running `supabase db push`. Never use `db push` to replay already-applied migrations or to bypass a history mismatch.
5. Configure server-side secrets in the deployment environment. Never commit the service-role key.

### Applying the pending P0 migrations to the hosted project (2026-12-25)

The hosted project was verified (anon REST, read-only) to be missing migrations 0006, 0007, and 0009: the catalog is empty (`places` and `deals` return `0` rows) and `place_refresh.last_error` is still readable by `anon`. Two equivalent ways to close the gap:

- **SQL Editor (fastest):** run `supabase/apply-p0-now.sql` in Dashboard → SQL Editor. It is idempotent, registers the versions in `supabase_migrations.schema_migrations`, and ends with `commit`.
- **CLI:** `supabase migration list` then `supabase db push` (the grant migration applied earlier under version `20261224091957` re-runs harmlessly if the local 0008 file is pushed; `GRANT` statements are idempotent).

Then verify with the anon REST probes above: `places` → 8 rows, `deals` → 10 rows, `place_refresh?select=last_error` → 42501, and `profiles` / `refresh_log` stay `401`.

## Security notes

- User-owned data is scoped to `auth.uid()` by RLS.
- Public clients can read only visible deals in preset or personally followed places.
- Client table grants are narrower than RLS alone: public catalog tables are read-only; user tables are authenticated-only; refresh logs are server-only.
- PostgreSQL `postgres` default privileges in `public` are hardened. The hosted `supabase_admin` default ACL could not be changed with the available database role and remains an explicit follow-up.
- Deal ingestion, refresh operations, place catalog administration, and refresh logs are intended for trusted server-side operations.
- Configure administrator authorization with Supabase Auth `app_metadata`; do not use user-editable `user_metadata` for roles.
- The legacy SQLite/Muse identity model is not interchangeable with Supabase Auth UUIDs; any data migration requires an explicit mapping and reviewed import plan.

## Hosted project status

- Project reference: `kohudnpeosuqcelxmpbs`.
- PostgreSQL 17 is active.
- Applied in the hosted migration history (verified 2026-12-25): the first five migrations plus 0008 (recorded as version `20261224091957_grant_user_places_select_for_public_place_rls`).
- **Pending in the hosted history: 0006, 0007, and 0009** — apply them with `supabase/apply-p0-now.sql` (SQL Editor) or `supabase db push`.
- The nine application tables have RLS enabled; private tables (`profiles`, `favorites`, `shopping_items`, `followed_stores`, `refresh_log`) correctly return `401` for `anon`.
- No Storage bucket or Edge Function has been created.
- The catalog is empty until 0009 is applied; preview deals inserted by 0009 are demo content to be replaced by the ingestion pipeline.
- The `refresh_log` table intentionally has no client RLS policy and no client table grants.

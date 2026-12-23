# DILLATNA database

PostgreSQL schema for DILLATNA, managed with Supabase.

## Contents

- `migrations/20261223015528_initial_dillatna_schema.sql`: nine-table schema, indexes, Auth profile trigger, and initial RLS policies.
- `migrations/20261223120008_harden_public_function_privileges.sql`: restricts direct client execution of internal trigger helpers.
- `migrations/20261223120019_index_foreign_keys.sql`: indexes foreign-key columns.
- `migrations/20261223120032_tighten_rls_and_constraints.sql`: tightens visibility rules, ownership constraints, validation, and indexes.
- `migrations/20261223120113_least_privilege_api_grants.sql`: aligns client table grants and PostgreSQL-owner default privileges with the hosted project.
- Tables: `profiles`, `places`, `user_places`, `deals`, `favorites`, `followed_stores`, `shopping_items`, `place_refresh`, and `refresh_log`.

## Apply

1. Install the Supabase CLI and authenticate.
2. Link this repository using `supabase link --project-ref <project-ref>`.
3. Compare local and remote history with `supabase migration list`.
4. Review the migration plan before running `supabase db push`. Never use `db push` to replay already-applied migrations or to bypass a history mismatch.
5. Configure server-side secrets in the deployment environment. Never commit the service-role key.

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
- The five migrations above are recorded as applied in the hosted migration history.
- The nine application tables have RLS enabled.
- No Storage bucket or Edge Function has been created.
- No city/deal seed data has been inserted; empty catalog states are intentional.
- The `refresh_log` table intentionally has no client RLS policy and no client table grants.

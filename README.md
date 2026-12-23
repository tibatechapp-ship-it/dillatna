# دِلّتنا | DILLATNA

Gulf Smart Deals & Savings Platform.

## Current status

- Supabase project is active and the initial database schema is applied.
- The current database contains the nine tables documented in [the Supabase guide](supabase/README.md).
- The original application source has been reviewed from the supplied PDF snapshot. It is a React + TypeScript application built for the Muse runtime, not a Flutter/FastAPI project.
- A direct copy into this repository is not yet safe: the PDF's extracted code text has bidirectional Arabic and syntax extraction damage, and the original runtime depends on `@hatch/space-sdk`.

## Migration rule

Port the original application behavior into a standalone React + TypeScript application and replace Muse server actions/SQLite with Supabase Auth, PostgreSQL, Storage, and server-side Edge Functions. Do not claim the app is migrated or connected until the source archive is recovered, the port is implemented, and end-to-end tests pass.

## Documents

- [Source inventory and recovery status](docs/SOURCE_INVENTORY.md)
- [Migration plan](docs/MIGRATION_PLAN.md)
- [Data model and security mapping](docs/DATA_MODEL_MAPPING.md)
- [Supabase setup](supabase/README.md)

## Safety

Never commit secrets. Browser code may use only the Supabase publishable/anon key; service-role or secret keys must remain server-side. Keep production data and schema changes protected by reviewed migrations.

# Original source inventory

## Source artifact reviewed

- User-provided file: `كود عروضنا كاملاً PDF.pdf`
- PDF title: **Arodna - Full Source Code**
- Snapshot states it contains 38 files converted from `arodna-code.zip`.
- Snapshot generated: 2026-12-23 (Asia/Riyadh).
- The PDF explicitly says it contains no secrets, no user data, and no database.

## Architecture identified

- Client: React + TypeScript under `client/`.
- Server: Muse TypeScript server actions under `server/src/actions.ts`.
- Data access: Drizzle ORM using SQLite tables in `server/src/schema.ts`.
- Migrations: nine Drizzle SQL files under `drizzle/`.
- Runtime: Muse TypeScript Space, slug `ttbyq-rwd`.
- Platform-specific dependencies: `@hatch/space-sdk/client`, `@hatch/space-sdk/fields`, and server action APIs.

This is not a Flutter application and it is not a FastAPI backend.

## Files listed by the source manifest

```text
AGENTS.md
DATA-PLAN.md
MANIFEST.txt
README-CODE.md
bunfig.toml
client/build.mjs
client/index.html
client/src/App.tsx
client/src/admin.tsx
client/src/api.ts
client/src/components.tsx
client/src/globals.d.ts
client/src/legal.tsx
client/src/lib.tsx
client/src/main.tsx
client/src/theme.css
client/tsconfig.json
drizzle/0001_initial.sql
drizzle/0002_deals_and_favorites.sql
drizzle/0003_places_multi_city.sql
drizzle/0004_deal_source_kind.sql
drizzle/0005_deal_store_alt_name.sql
drizzle/0006_deal_flyer_blob.sql
drizzle/0007_p1_user_platform.sql
drizzle/0008_p2_ops_admin_refresh_status.sql
drizzle/0009_expansion_user_places_preset_cities.sql
drizzle/meta/_journal.json
package.json
server/src/actions.ts
server/src/codeBundle.ts
server/src/codeSources.ts
server/src/pipeline.test.ts
server/src/pipeline.ts
server/src/registry.ts
server/src/schema.ts
server/tsconfig.json
space.json
tsconfig.base.json
```

## Recovery limitation

The supplied artifact is a PDF rendering of source, not the original ZIP or a Git repository. Code extraction from the PDF is not byte-faithful: some right-to-left Arabic string literals and punctuation are reordered or damaged by text extraction, and long source files span multiple rendered pages. Reconstructing executable source from this text would risk introducing silent syntax and behavior changes.

**Therefore, the original application source files have not been copied into this repository in this change.** The PDF is retained in the user's Library; it has not been uploaded here as an executable source tree.

## Required input to complete source transfer

Provide the original `arodna-code.zip` (or the original Git repository URL / Muse export ZIP). Once available, compare the archive against this manifest, scan it for secrets, then import the exact source into a dedicated branch before adapting the runtime.

# Migration plan: Muse Space to standalone DILLATNA

## Goal

Preserve the current deals experience while removing the dependency on the Muse runtime and replacing its SQLite-backed server actions with a supported Supabase architecture.

## Phase 0 — source recovery (blocking)

1. Obtain the original `arodna-code.zip` or original repository. Do not rebuild source files from PDF text.
2. Verify all 38 manifest entries and compare checksums/file sizes where available.
3. Inspect dependency licenses and scan the archive for secrets, private URLs, and embedded credentials.
4. Record a baseline of existing behavior and tests.

Exit: exact source tree recovered and reviewed.

## Phase 1 — standalone client

1. Convert the Muse entry/build configuration to a standard Vite + React + TypeScript app.
2. Replace `@hatch/space-sdk/client` query/runtime integrations with a normal app bootstrap and typed data client.
3. Preserve Arabic RTL layout, responsive screens, search/filter/sort, deal details, favorites, followed stores, shopping list, country/city picker, and legal screens.
4. Replace the Muse code-download/admin assumptions with explicit authenticated application routes.

Exit: client builds independently with no `@hatch/space-sdk` imports.

## Phase 2 — Supabase identity and data

1. Use Supabase Auth as the identity source; all user-owned rows use UUID `auth.uid()`.
2. Map the Muse `userKey` / `museId` behavior to authenticated Supabase users. Do not preserve the shared `owner` fallback as an authorization identity.
3. Replace Drizzle SQLite calls with typed Supabase queries or server-side RPC/Edge Functions.
4. Keep catalog reads constrained by the current user's followed places and preset places.
5. Keep favorites, followed stores, profile, and shopping items isolated per user by RLS.

Exit: auth and core CRUD integration tests pass under two distinct test users, including cross-user denial.

## Phase 3 — privileged deal ingestion

1. Move refresh, store search, extraction, flyer fetching, admin operations, and scheduled jobs to server-side Edge Functions or another trusted server.
2. Keep search/inference provider credentials and Supabase service-role credentials server-side only.
3. Validate source URLs, redirect destinations, DNS/IP ranges, response sizes, content types, and file signatures before fetching or storing external content.
4. Use bounded concurrency, timeouts, per-place failure isolation, and audit logs.
5. Preserve the source classification rule: official only when both domain and store identity match the verified registry; otherwise aggregator/other.

Exit: ingestion runs server-side with auditability, SSRF defenses, and no client privilege escalation.

## Phase 4 — storage and flyer pages

1. Replace SQLite blob references with Supabase Storage object paths.
2. Define private/public bucket policy based on actual flyer licensing and intended visibility.
3. Use signed URLs where objects should not be public.
4. Enforce file size, MIME, signature, and retention limits.

Exit: upload/read/delete authorization tests pass and no privileged key reaches the browser.

## Phase 5 — verification and release

- Unit tests for normalization, geography, source classification, extraction validation, and price calculations.
- RLS tests for all user-owned tables and anonymous catalog reads.
- Integration tests for signup, session refresh, profile, followed places, favorites, shopping list, and deals.
- Edge Function tests for refresh, store search, flyer fetch, admin actions, and failure recovery.
- Build, typecheck, lint, dependency audit, and end-to-end mobile viewport checks.
- Deployment and rollback instructions.

Exit: reproducible CI evidence, no unresolved P0 findings, and a reviewed release candidate.

## Explicitly not done

This branch does not claim that the original app has been imported, that Muse server actions have been ported, or that the frontend is connected to Supabase. Those steps depend on recovery of the original ZIP/repository and implementation of the phases above.

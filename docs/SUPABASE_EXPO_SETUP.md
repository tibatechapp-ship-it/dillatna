# Supabase + Expo EAS environments

Project: `kohudnpeosuqcelxmpbs`

## Public client variables

The repository's `.env` contains only the public project URL and publishable key used by the Android preview build. Both values are intentionally bundled into the client app. Do not add privileged credentials to this file.

For EAS cloud builds, also set these two variables in each Expo EAS environment (Development, Preview, Production):

- `EXPO_PUBLIC_SUPABASE_URL=https://kohudnpeosuqcelxmpbs.supabase.co`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<Supabase publishable key>`

The publishable key is intentionally bundled into the mobile application. It is not a secret. Authorization must be enforced by Postgres grants and RLS.

Never set a Supabase secret key, legacy service_role key, database password, or personal access token as an `EXPO_PUBLIC_*` variable.

## Link the Expo application to an EAS project

The current `app.json` does not yet contain `expo.extra.eas.projectId`. Do not invent this value. From an authenticated Expo account, run:

```sh
eas init
```

Use the intended Expo project, then commit the generated `extra.eas.projectId` value to `app.json`. Verify the owner and project slug in the Expo dashboard before creating cloud environments or starting EAS builds.

## EAS profiles

- `development`: internal development-client APK; uses EAS environment `development`.
- `preview`: internal standalone APK; uses EAS environment `preview`.
- `production`: Android App Bundle; uses EAS environment `production`.

Configure each EAS environment from an authenticated developer machine or the Expo dashboard. Example commands (run once per environment, changing `--environment`):

```sh
eas env:create --name EXPO_PUBLIC_SUPABASE_URL --value https://kohudnpeosuqcelxmpbs.supabase.co --environment development --visibility plaintext
eas env:create --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value '<publishable-key>' --environment development --visibility plaintext
```

Repeat with `preview` and `production`. Public client values use plaintext visibility because they are compiled into the app; this does not make them privileged. Do not put secret keys in client builds.

For local development, copy `.env.example` to `.env.local` and fill the publishable key. Local override files such as `.env.local` remain git-ignored. The committed `.env` is an explicit exception containing public client configuration only.

## Validation before release

1. Confirm both variables exist in all three EAS environments.
2. Run `eas env:list --environment development`, then preview and production. Verify names and visibility; do not paste values into logs.
3. Run `npx expo-doctor` and `npx expo export --platform android`.
4. Build the preview APK with `eas build --platform android --profile preview`.
5. Test sign-in, session persistence after app restart, profile read/update, favorites, and shopping list against the intended environment.
6. Verify RLS and project advisors before production rollout.

## Environment isolation

The current Supabase project is the production project. Do not point Preview or Development at a production database for destructive testing. Until separate Supabase projects are provisioned, use the current project only for non-destructive integration checks. Preset cities and clearly labeled preview deals are seeded as configuration by migration `20261224130000`; real offers come from the ingestion pipeline or `supabase/seed_real_deals_template.sql`, and preview rows (`deal_key like 'preview-%'`) can be deleted once replaced. Do not delete user data or run destructive tests against this project.

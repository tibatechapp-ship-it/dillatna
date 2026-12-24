const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const supabasePublishableKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  // Backward compatibility for existing local/EAS environments during key migration.
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

// Only accept an HTTPS Supabase project URL; malformed values must never reach createClient.
const hasValidSupabaseUrl = /^https:\/\/[^\s/]+\.[^\s/]+/.test(supabaseUrl ?? "");

export const env = {
  supabaseUrl,
  // Keep the existing property name to avoid changing consumers in this patch.
  supabaseAnonKey: supabasePublishableKey,
  hasSupabaseConfig: Boolean(hasValidSupabaseUrl && supabaseUrl && supabasePublishableKey),
} as const;

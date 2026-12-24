const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const supabasePublishableKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  // Backward compatibility for existing EAS/GitHub environments during key migration.
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

const hasValidSupabaseUrl = /^https:\/\/[^\s/]+\.[^\s/]+/.test(supabaseUrl ?? "");

export const env = {
  supabaseUrl,
  supabaseAnonKey: supabasePublishableKey,
  hasSupabaseConfig: Boolean(hasValidSupabaseUrl && supabaseUrl && supabasePublishableKey),
} as const;

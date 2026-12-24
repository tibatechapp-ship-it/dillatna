const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

// Only treat a syntactically valid HTTPS project URL as configured, so a malformed
// value never reaches createClient and the app degrades to the offline notice instead.
const hasValidSupabaseUrl = /^https:\/\/[^\s/]+\.[^\s/]+/.test(supabaseUrl ?? "");

export const env = {
  supabaseUrl,
  supabaseAnonKey,
  hasSupabaseConfig: Boolean(hasValidSupabaseUrl && supabaseUrl && supabaseAnonKey),
} as const;

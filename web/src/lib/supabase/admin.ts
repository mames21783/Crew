import "server-only";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { clean } from "@/lib/env";
import { supabaseUrl } from "@/lib/env";

// Supabase -> Project Settings -> API Keys -> Secret keys. Server only:
// it skips the access rules, so it is used just for payment updates that
// come from Stripe, never with anything a visitor typed.
const secretKey = clean(
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY,
  "SUPABASE_SECRET_KEY",
);

export const hasAdminKey = Boolean(secretKey && supabaseUrl);

let client: SupabaseClient | null = null;

/** A database client with full rights. Null until SUPABASE_SECRET_KEY is set. */
export function adminClient(): SupabaseClient | null {
  if (!hasAdminKey) return null;
  client ??= createSupabaseClient(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}

import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { clean } from "@/lib/env";
import { getViewer } from "@/lib/data";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// The founder's private area (/founder). Only the email addresses listed in
// FOUNDER_EMAILS (Vercel -> Settings -> Environment Variables) can open it.
// Everyone else gets "page not found", so owners never learn it exists.
const founderEmails = clean(process.env.FOUNDER_EMAILS, "FOUNDER_EMAILS")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter((e) => e.includes("@"));

export const founderConfigured = founderEmails.length > 0;

/** True when the email is on the founder list. */
export function isFounderEmail(email: string | null | undefined): boolean {
  return Boolean(email) && founderEmails.includes(String(email).trim().toLowerCase());
}

/** True when the signed-in person is the founder (checked on the server, from the verified sign-in). */
export const viewerIsFounder = cache(async (): Promise<boolean> => {
  if (!founderConfigured) return false;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return false;
  // Only trust an email the person proved they own by signing in with it.
  return isFounderEmail(claims.email as string | undefined);
});

/**
 * Use at the top of every founder page and action. Returns the full-rights
 * database client. Anyone else gets a 404.
 */
export async function requireFounder() {
  await getViewer(); // signed-out people go to /login
  if (!(await viewerIsFounder())) notFound();
  const db = adminClient();
  return { db };
}

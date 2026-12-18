import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { viewerIsFounder } from "@/lib/founder";
import { adminClient } from "@/lib/supabase/admin";

// Admin mode: the founder opens an owner's app from Cuadrix HQ, which sets
// this cookie. Checked again on every request: the founder's own sign-in and
// the cookie. Money, banking, the plan and the owner's own details stay
// locked, and every screen and change is logged for the owner to see.

export const SUPPORT_COOKIE = "cuadrix_support";
/** Admin mode turns itself off after this long. */
export const SUPPORT_HOURS = 4;

export type SupportSession = { businessId: string };

/** The business the founder is viewing right now, or null for normal use. */
export const getSupportSession = cache(async (): Promise<SupportSession | null> => {
  const businessId = (await cookies()).get(SUPPORT_COOKIE)?.value;
  if (!businessId || !/^[0-9a-f-]{36}$/i.test(businessId)) return null;
  if (!(await viewerIsFounder())) return null;
  if (!adminClient()) return null;
  return { businessId };
});

/** Write down what the founder looked at or changed. The owner sees this list. */
export async function logSupportVisit(session: SupportSession, path: string) {
  const db = adminClient();
  if (!db) return;
  const { error } = await db.from("support_access_log").insert({ business_id: session.businessId, path: path.slice(0, 300) });
  if (error) console.error("logSupportVisit failed", error.message);
}

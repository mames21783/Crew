"use server";

import { getSupportSession, logSupportVisit } from "@/lib/support";

/** Cuadrix opened a screen while viewing an owner's app: write it down for the owner. */
export async function logSupportView(path: string) {
  const session = await getSupportSession();
  if (!session) return;
  await logSupportVisit(session, String(path ?? "").slice(0, 300));
}

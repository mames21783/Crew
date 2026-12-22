"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { getMembership, getViewer } from "@/lib/data";
import { getSupportSession } from "@/lib/support";
import { isDemoEmail } from "@/lib/demo";
import { publicOrigin, sendFounderAlert } from "@/lib/health";
import { forgetThisPhone } from "@/lib/push-device";
import { clearOwnerStash } from "@/lib/owner-stash-server";

export type DeleteState = { error?: "wrong" | "tryAgain" };

/**
 * "Delete my account" (Apple requires it in the app). Saves the request, tells
 * Michael, stops this person's notifications and signs them out on every phone.
 * The data itself is deleted from HQ within 30 days (pilot agreement promise).
 */
export async function requestDeletion(_prev: DeleteState, form: FormData): Promise<DeleteState> {
  const confirm = String(form.get("confirm") ?? "").trim().toUpperCase();
  if (confirm !== "DELETE" && confirm !== "BORRAR") return { error: "wrong" };
  // Admin mode never deletes an owner's account for them.
  if (await getSupportSession()) return { error: "tryAgain" };
  const viewer = await getViewer();
  const db = adminClient();
  if (!db) return { error: "tryAgain" };
  const membership = await getMembership().catch(() => null);
  const demo = isDemoEmail(viewer.email ?? undefined);

  if (!demo) {
    const { error } = await db.from("account_deletion_requests").insert({
      user_id: viewer.id,
      business_id: membership?.business.id ?? null,
      business_name: (membership?.business.name ?? "").slice(0, 200),
      role: membership?.role ?? "",
      email: viewer.email ?? "",
      phone: viewer.phone ?? "",
      reason: String(form.get("reason") ?? "").trim().slice(0, 1000),
    });
    if (error) {
      console.error("deletion request failed", error.message);
      return { error: "tryAgain" };
    }
    await db.from("push_devices").delete().eq("user_id", viewer.id);
    const who = `${membership?.business.name || viewer.email || viewer.phone || viewer.id} (${membership?.role ?? "no business"})`;
    await sendFounderAlert(`Account deletion requested: ${who}. Delete within 3 days, so the backup copies are gone within 30.`, `${publicOrigin()}/founder`).catch(() => false);
  }

  await forgetThisPhone();
  await clearOwnerStash();
  // Signed out everywhere: this is the one place "global" is right.
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "global" });
  redirect("/login?deleted=1");
}

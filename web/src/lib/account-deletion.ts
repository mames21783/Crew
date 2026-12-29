import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

const BUCKETS = ["logos", "estimate-photos", "receipts", "problem-reports", "chat-media"];

/** Every file under "<prefix>/" in a bucket, folders included. */
export async function removeFolder(db: SupabaseClient, bucket: string, prefix: string, depth = 0): Promise<void> {
  if (depth > 4) return;
  const { data } = await db.storage.from(bucket).list(prefix, { limit: 1000 });
  if (!data?.length) return;
  const files = data.filter((f) => f.id).map((f) => `${prefix}/${f.name}`);
  const folders = data.filter((f) => !f.id).map((f) => `${prefix}/${f.name}`);
  if (files.length) await db.storage.from(bucket).remove(files);
  for (const folder of folders) await removeFolder(db, bucket, folder, depth + 1);
}

/**
 * Deletes what a "Delete my account" request covers (HQ button). An owner's
 * request deletes the whole business: customers, estimates, invoices, documents,
 * jobs, photos, receipts, voice recordings and the logo. Anyone else loses only their own sign-in.
 */
export async function deleteAccountNow(db: SupabaseClient, requestId: string): Promise<{ ok: boolean; problem?: string }> {
  const { data: req } = await db.from("account_deletion_requests").select("id, user_id, business_id, role, done_at").eq("id", requestId).maybeSingle();
  if (!req) return { ok: false, problem: "not found" };
  if (req.done_at) return { ok: true };
  const businessId = req.business_id as string | null;
  if (businessId && req.role === "owner") {
    // Rows that point at customers go first: customers can't be deleted while they're used.
    for (const table of ["customer_documents", "invoices", "estimates"]) {
      const { error } = await db.from(table).delete().eq("business_id", businessId);
      if (error && error.code !== "42P01") return { ok: false, problem: `${table}: ${error.message}` };
    }
    for (const bucket of BUCKETS) await removeFolder(db, bucket, businessId).catch(() => {});
    const { error } = await db.from("businesses").delete().eq("id", businessId);
    if (error) return { ok: false, problem: `business: ${error.message}` };
  }
  await db.from("push_devices").delete().eq("user_id", req.user_id);
  const { error: userError } = await db.auth.admin.deleteUser(req.user_id as string);
  if (userError && !/not found/i.test(userError.message)) return { ok: false, problem: `sign-in: ${userError.message}` };
  await db.from("account_deletion_requests").update({ done_at: new Date().toISOString() }).eq("id", requestId);
  return { ok: true };
}

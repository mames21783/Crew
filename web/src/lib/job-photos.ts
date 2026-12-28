import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { PHOTO_BUCKET } from "@/lib/estimate-photos";
import { isLinkToken } from "@/lib/link-token";

// Before and after photos on a job. Same private bucket as estimate photos;
// read here with the server key, always after the caller checked who may see the job.

/** Photos on one job, plenty for a before/after set. */
export const JOB_PHOTO_LIMIT = 24;
const LINK_SECONDS = 60 * 60;

export type JobPhoto = { id: string; job_id: string; kind: "before" | "after"; show_customer: boolean; created_at: string; url: string | null };
type Row = Omit<JobPhoto, "url"> & { path: string };

const COLUMNS = "id, job_id, kind, path, show_customer, created_at";

async function sign(rows: Row[]): Promise<JobPhoto[]> {
  const db = adminClient();
  if (!db || rows.length === 0) return [];
  const { data, error } = await db.storage.from(PHOTO_BUCKET).createSignedUrls(rows.map((r) => r.path), LINK_SECONDS);
  if (error) console.error("job photo links failed", error);
  const urls = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
  return rows.map(({ path, ...r }) => ({ ...r, url: urls.get(path) ?? null }));
}

/** A job's photos, oldest first. Null before 0041 is run, so pages can hide the card. */
export async function jobPhotos(jobId: string): Promise<JobPhoto[] | null> {
  const db = adminClient();
  if (!db) return null;
  const { data, error } = await db.from("job_photos").select(COLUMNS).eq("job_id", jobId).order("created_at", { ascending: true });
  if (error) {
    if (error.code !== "42P01" && error.code !== "PGRST205") console.error("jobPhotos failed", error);
    return null;
  }
  return sign(data as Row[]);
}

/** The before/after photos the customer sees on their invoice link: the jobs done for that invoice's estimate. */
export async function publicInvoiceJobPhotos(token: string): Promise<JobPhoto[]> {
  const db = adminClient();
  if (!db || !isLinkToken(token)) return [];
  try {
    const { data: inv } = await db.from("invoices").select("business_id, estimate_id, kind").eq("public_token", token).maybeSingle();
    // Not on a deposit invoice: that's asked for before the work starts.
    if (!inv?.estimate_id || inv.kind === "deposit") return [];
    const { data: jobs } = await db.from("jobs").select("id").eq("business_id", inv.business_id).eq("estimate_id", inv.estimate_id).neq("status", "canceled");
    const ids = (jobs ?? []).map((j) => j.id as string);
    if (!ids.length) return [];
    const { data, error } = await db.from("job_photos").select(COLUMNS).in("job_id", ids).eq("show_customer", true)
      .order("created_at", { ascending: true }).limit(48);
    if (error || !data) return [];
    return (await sign(data as Row[])).filter((p) => p.url);
  } catch {
    return [];
  }
}

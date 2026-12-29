import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient } from "@/lib/supabase/admin";
import { isLinkToken } from "@/lib/link-token";

/** Private bucket: pictures of customers' homes are only reachable by short-lived signed links. */
export const PHOTO_BUCKET = "estimate-photos";
/** Largest photo the app accepts. The phone shrinks photos well below this first. */
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
/** Photos on one estimate. Plenty for a walk-around; keeps storage per owner small. */
export const PHOTO_LIMIT = 12;
/** Signed links last an hour: long enough to look, short enough not to leak. */
const LINK_SECONDS = 60 * 60;

export type EstimatePhoto = {
  id: string;
  estimate_id: string;
  caption: string;
  show_customer: boolean;
  created_at: string;
  url: string | null;
};

type Row = Omit<EstimatePhoto, "url"> & { path: string };

async function sign(db: SupabaseClient, rows: Row[]): Promise<EstimatePhoto[]> {
  if (rows.length === 0) return [];
  const { data, error } = await db.storage.from(PHOTO_BUCKET).createSignedUrls(rows.map((r) => r.path), LINK_SECONDS);
  if (error) console.error("estimate photo links failed", error);
  const urls = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
  return rows.map(({ path, ...r }) => ({ ...r, url: urls.get(path) ?? null }));
}

/**
 * Photos on these estimates, oldest first, with links to see them.
 * Before 0027_estimate_photos.sql is run it returns null, so pages can hide the photo card.
 */
export async function listEstimatePhotos(db: SupabaseClient, estimateIds: string[]): Promise<EstimatePhoto[] | null> {
  if (estimateIds.length === 0) return [];
  const { data, error } = await db
    .from("estimate_photos")
    .select("id, estimate_id, path, caption, show_customer, created_at")
    .in("estimate_id", estimateIds)
    .order("created_at", { ascending: true });
  if (error) {
    if (error.code !== "42P01" && error.code !== "PGRST205") console.error("listEstimatePhotos failed", error);
    return null;
  }
  return sign(db, data as Row[]);
}

/** The photos the owner chose to show on the customer's estimate link. Never breaks the page. */
export async function publicEstimatePhotos(token: string): Promise<EstimatePhoto[]> {
  const db = adminClient();
  if (!db || !isLinkToken(token)) return [];
  try {
    const { data: est } = await db.from("estimates").select("id").eq("public_token", token).maybeSingle();
    if (!est) return [];
    const { data, error } = await db
      .from("estimate_photos")
      .select("id, estimate_id, path, caption, show_customer, created_at")
      .eq("estimate_id", (est as { id: string }).id)
      .eq("show_customer", true)
      .order("created_at", { ascending: true });
    if (error || !data) return [];
    return (await sign(db, data as Row[])).filter((p) => p.url);
  } catch {
    return [];
  }
}

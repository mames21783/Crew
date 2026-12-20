import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getEstimate, readDb } from "@/lib/data";
import { loadTexts } from "@/lib/bilingual";
import { ownerLine } from "@/lib/texts";
import { crewJob, getCrewSelf } from "@/lib/jobs";
import { adminClient } from "@/lib/supabase/admin";
import { shoppingLines, type ShopLine } from "@/lib/shopping";

type RawItem = { position: number; kind: string; description: string; description_customer: string; quantity: number; unit_price_cents: number };

async function linesFor(db: SupabaseClient, estimateId: string, items: RawItem[], customerLang: "es" | "en"): Promise<ShopLine[]> {
  const texts = (await loadTexts(db as never, [estimateId])).get(estimateId);
  return shoppingLines(items.map((i) => ({
    kind: i.kind, quantity: Number(i.quantity), unit_price_cents: Number(i.unit_price_cents),
    es: ownerLine(i, texts, "es", customerLang), en: ownerLine(i, texts, "en", customerLang),
  })));
}

/** The owner's shopping list for one estimate. */
export async function estimateShopping(id: string) {
  const estimate = await getEstimate(id);
  if (!estimate) return null;
  const lines = await linesFor(await readDb() as unknown as SupabaseClient, estimate.id, estimate.estimate_items, estimate.customers?.language ?? "en");
  return { estimate, lines };
}

/**
 * A crew member's shopping list for a job they're on. Crew can't read estimates,
 * so the material lines are read with the server key, only after the access rules
 * have shown the job is theirs. No prices.
 */
export async function crewShopping(jobId: string) {
  const [self, job] = await Promise.all([getCrewSelf(), crewJob(jobId)]);
  if (!self || !job) return null;
  if (!job.estimate_id) return { job, lines: [] as ShopLine[] };
  const db = adminClient();
  if (!db) return { job, lines: [] as ShopLine[] };
  const { data } = await db.from("estimate_items").select("position, kind, description, description_customer, quantity, unit_price_cents")
    .eq("business_id", self.business.id).eq("estimate_id", job.estimate_id).eq("kind", "material").order("position").limit(300);
  const lines = await linesFor(db, job.estimate_id, (data ?? []) as RawItem[], job.customer?.language ?? "en");
  return { job, lines: lines.map((l) => ({ ...l, cents: 0 })) };
}

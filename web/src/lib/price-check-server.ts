import "server-only";
import { readDb, requireBusiness } from "@/lib/data";
import { checkPrices, usualPrices, type PriceFlag } from "@/lib/price-check";

/** The price check for one estimate: its lines against typical prices, the owner's past lines and record. */
export async function priceCheck(estimateId: string): Promise<PriceFlag[]> {
  const { business } = await requireBusiness();
  const db = await readDb();
  const yearAgo = new Date(Date.now() - 365 * 86_400_000).toISOString();
  const halfYear = new Date(Date.now() - 180 * 86_400_000).toISOString();
  const [{ data: lines }, { data: past }, { data: decided }] = await Promise.all([
    db.from("estimate_items").select("description, kind, quantity, unit_price_cents").eq("business_id", business.id).eq("estimate_id", estimateId).order("position"),
    db.from("estimate_items").select("description, unit_price_cents, estimates!inner (status, created_at)").eq("business_id", business.id)
      .neq("estimate_id", estimateId).in("estimates.status", ["sent", "accepted", "declined"]).gte("estimates.created_at", yearAgo).limit(5000),
    db.from("estimates").select("status").eq("business_id", business.id).in("status", ["accepted", "declined"]).gte("responded_at", halfYear).limit(2000),
  ]);
  const won = (decided ?? []).filter((e) => e.status === "accepted").length;
  return checkPrices(
    (lines ?? []).map((l) => ({ ...l, quantity: Number(l.quantity), unit_price_cents: Number(l.unit_price_cents) })) as never,
    usualPrices((past ?? []).map((p) => ({ description: p.description as string, unit_price_cents: Number(p.unit_price_cents) }))),
    { won, decided: (decided ?? []).length },
  );
}

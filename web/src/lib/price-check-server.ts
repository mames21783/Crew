import "server-only";
import { readDb, requireBusiness } from "@/lib/data";
import { areaForZip, checkPrices, usualPrices, type Area, type PriceFlag } from "@/lib/price-check";
import { stateOf, zipFromAddress } from "@/lib/tax";

const areaOf = (address: string | null | undefined): Area | null => {
  const zip = zipFromAddress(address ?? "");
  return zip ? areaForZip(zip, stateOf(zip)) : null;
};

/** Where the job is: the customer's ZIP, else the ZIP most of the owner's customers have. */
async function jobArea(db: Awaited<ReturnType<typeof readDb>>, businessId: string, estimateId: string): Promise<Area | null> {
  const { data: est } = await db.from("estimates").select("customers (address)").eq("business_id", businessId).eq("id", estimateId).maybeSingle();
  const c = (est as { customers?: { address?: string } | { address?: string }[] } | null)?.customers;
  const own = areaOf(Array.isArray(c) ? c[0]?.address : c?.address);
  if (own) return own;
  const { data: all } = await db.from("customers").select("address").eq("business_id", businessId).neq("address", "").limit(500);
  const count = new Map<string, { area: Area; n: number }>();
  for (const row of all ?? []) {
    const a = areaOf(row.address as string);
    if (a) count.set(a.name, { area: a, n: (count.get(a.name)?.n ?? 0) + 1 });
  }
  return [...count.values()].sort((x, y) => y.n - x.n)[0]?.area ?? null;
}

export type PriceCheck = { flags: PriceFlag[]; area: Area | null };

/** The price check for one estimate (`names`: its lines by position, in the app's language): its lines against typical prices (local pay by ZIP), the owner's past lines and record. */
export async function priceCheck(estimateId: string, names?: Map<number, string>): Promise<PriceCheck> {
  const { business } = await requireBusiness();
  const db = await readDb();
  const yearAgo = new Date(Date.now() - 365 * 86_400_000).toISOString();
  const halfYear = new Date(Date.now() - 180 * 86_400_000).toISOString();
  const [{ data: lines }, { data: past }, { data: decided }, area] = await Promise.all([
    db.from("estimate_items").select("position, description, kind, quantity, unit_price_cents").eq("business_id", business.id).eq("estimate_id", estimateId).order("position"),
    db.from("estimate_items").select("description, unit_price_cents, estimates!inner (status, created_at)").eq("business_id", business.id)
      .neq("estimate_id", estimateId).in("estimates.status", ["sent", "accepted", "declined"]).gte("estimates.created_at", yearAgo).limit(5000),
    db.from("estimates").select("status").eq("business_id", business.id).in("status", ["accepted", "declined"]).gte("responded_at", halfYear).limit(2000),
    jobArea(db, business.id, estimateId).catch(() => null),
  ]);
  const won = (decided ?? []).filter((e) => e.status === "accepted").length;
  const flags = checkPrices(
    (lines ?? []).map((l) => ({ ...l, label: names?.get(l.position as number), quantity: Number(l.quantity), unit_price_cents: Number(l.unit_price_cents) })) as never,
    usualPrices((past ?? []).map((p) => ({ description: p.description as string, unit_price_cents: Number(p.unit_price_cents) }))),
    { won, decided: (decided ?? []).length },
    area,
  );
  return { flags, area };
}

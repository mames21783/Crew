/** "$1,234.50" from 123450 cents. */
export function formatMoney(cents: number, lang: "es" | "en" = "en"): string {
  return new Intl.NumberFormat(lang === "es" ? "es-US" : "en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

/** Cents from what someone typed: "45", "45.5", "$1,200.00". Null if it isn't a price. */
export function parseMoney(input: string): number | null {
  const clean = input.replace(/[$,\s]/g, "");
  if (!/^\d{1,7}(\.\d{0,2})?$/.test(clean)) return null;
  return Math.round(parseFloat(clean) * 100);
}

/** A quantity like "1", "2.5". Null if it isn't one. */
export function parseQuantity(input: string): number | null {
  const clean = input.replace(/[,\s]/g, "");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(clean)) return null;
  const n = parseFloat(clean);
  return n > 0 ? n : null;
}

/** Same rounding as the database: each line rounded to the cent. */
export function lineTotal(quantity: number, unitPriceCents: number): number {
  return Math.round(quantity * unitPriceCents);
}

export type Discount = { kind: "percent" | "amount"; value: number };

/** Same math as the database: the discount comes off before tax, and never below zero. */
export function totals(
  items: { quantity: number; unit_price_cents: number }[],
  taxPercent: number,
  discount: Discount = { kind: "percent", value: 0 },
) {
  const subtotal = items.reduce((sum, i) => sum + lineTotal(i.quantity, i.unit_price_cents), 0);
  const raw = discount.kind === "percent" ? Math.round((subtotal * discount.value) / 100) : Math.round(discount.value * 100);
  const discountCents = Math.min(subtotal, Math.max(0, raw));
  const tax = Math.round(((subtotal - discountCents) * taxPercent) / 100);
  return { subtotal, discount: discountCents, tax, total: subtotal - discountCents + tax };
}

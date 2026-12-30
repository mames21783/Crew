/** "$1,234.50" from 123450 cents. */
export function formatMoney(cents: number, lang: "es" | "en" = "en"): string {
  return new Intl.NumberFormat(lang === "es" ? "es-US" : "en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

/**
 * What someone typed, as plain digits. Phones set to Spanish often have a comma where the
 * US has a point, so "45,50" is 45.50 (never 4550) and "1.200,50" is 1200.50, while
 * "1,200" stays twelve hundred. Commas anywhere else ("12,34,5") make it null, so it's asked again.
 */
export function plainNumber(input: string): string | null {
  const s = input.replace(/[$%\s]/g, "");
  if (!s.includes(",")) return s;
  if (/^(\d+|\d{1,3}(\.\d{3})+)?,\d{0,2}$/.test(s)) return s.replace(/\./g, "").replace(",", ".");
  if (/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(s)) return s.replace(/,/g, "");
  return null;
}

/** A typed amount or percent as a number: 0 when empty, NaN when it isn't one. */
export function typedNumber(input: string): number {
  const clean = plainNumber(input);
  return clean === null ? NaN : Number(clean);
}

/** Cents from what someone typed: "45", "45.5", "45,50", "$1,200.00". Null if it isn't a price. */
export function parseMoney(input: string): number | null {
  const clean = plainNumber(input);
  if (clean === null || !/^(\d{1,7}(\.\d{0,2})?|\.\d{1,2})$/.test(clean)) return null;
  return Math.round(parseFloat(clean) * 100);
}

/** A typed price as shown in a box that already has its "$": "9800" is "9,800", "45,5" is "45.50". What isn't a price stays as typed. */
export function tidyMoney(input: string): string {
  const cents = parseMoney(input);
  if (cents === null) return input;
  return (cents / 100).toLocaleString("en-US", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 });
}

/** A quantity like "1", "2.5". Null if it isn't one. */
export function parseQuantity(input: string): number | null {
  const clean = plainNumber(input);
  if (clean === null || !/^(\d{1,6}(\.\d{0,2})?|\.\d{1,2})$/.test(clean)) return null;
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

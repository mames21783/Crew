// What still has to be filled in or fixed before an estimate can be saved, in the order it's
// on the screen. The same rules as check() in estimates/actions.ts, which has the last word.
// Kept free of React so it can be unit tested.
import { isEmptyRow } from "./estimate-rows.ts";
import { parseMoney, parseQuantity, typedNumber } from "./money.ts";

export type EstimateProblem = {
  /** The id of the box on the screen. */
  id: string;
  field: "customer" | "noLines" | "description" | "quantity" | "price" | "title" | "discount" | "tax" | "validUntil" | "message" | "notes";
  why: "missing" | "wrong" | "long";
  /** The line it's on. */
  row?: number;
};

type Row = { key: number; description: string; description_customer: string; quantity: string; price: string };

export type EstimateToCheck = {
  customer_id: string;
  title: string;
  rows: Row[];
  discountKind: "percent" | "amount";
  discount: string;
  tax: string;
  valid_until: string;
  message: string;
  notes: string;
};

const between = (n: number, max: number) => Number.isFinite(n) && n >= 0 && n <= max;

export function estimateProblems(f: EstimateToCheck): EstimateProblem[] {
  const out: EstimateProblem[] = [];
  if (!f.customer_id) out.push({ id: "customer_id", field: "customer", why: "missing" });
  if (f.title.trim().length > 160) out.push({ id: "title", field: "title", why: "long" });

  const used = f.rows.filter((r) => !isEmptyRow(r));
  if (!used.length && f.rows.length) out.push({ id: `d-${f.rows[0].key}`, field: "noLines", why: "missing", row: f.rows[0].key });
  for (const r of used) {
    if (!r.description.trim()) out.push({ id: `d-${r.key}`, field: "description", why: "missing", row: r.key });
    if (r.quantity.trim() && parseQuantity(r.quantity) === null) out.push({ id: `q-${r.key}`, field: "quantity", why: "wrong", row: r.key });
    if (parseMoney(r.price) === null) out.push({ id: `p-${r.key}`, field: "price", why: r.price.trim() ? "wrong" : "missing", row: r.key });
  }

  if (!between(typedNumber(f.discount), f.discountKind === "percent" ? 100 : 1_000_000)) {
    out.push({ id: "discount_value", field: "discount", why: "wrong" });
  }
  if (!between(Number(f.tax.trim().replace(/%$/, "").replace(",", ".")), 30)) out.push({ id: "tax_percent", field: "tax", why: "wrong" });
  if (f.valid_until && !/^\d{4}-\d{2}-\d{2}$/.test(f.valid_until)) out.push({ id: "valid_until", field: "validUntil", why: "wrong" });
  if (f.message.trim().length > 2000) out.push({ id: "message", field: "message", why: "long" });
  if (f.notes.trim().length > 2000) out.push({ id: "notes", field: "notes", why: "long" });
  return out;
}

// Puts calculator or AI lines on an estimate without doubling up lines that are already there.
// Kept free of React so it can be unit tested.
import { typedNumber } from "./money.ts";

export type PlacedRow = {
  description: string;
  description_customer: string;
  price: string;
  /** The calculator the line came from. Lines loaded from a saved estimate have none. */
  pack?: string;
  /** True for lines the AI draft added. */
  fromDraft?: boolean;
};

export const isEmptyRow = (r: PlacedRow) => !r.description.trim() && !r.price.trim() && !r.description_customer.trim();

/**
 * Takes out the rows `isOld` picks and empty rows, and puts `added` where the first old row was
 * (or at the end), so a second run replaces the first instead of adding the same lines twice.
 */
export function placeRows<T extends PlacedRow>(all: T[], added: T[], isOld: (r: T) => boolean): T[] {
  const out: T[] = [];
  let at = -1;
  for (const r of all) {
    if (isOld(r)) {
      if (at < 0) at = out.length;
      continue;
    }
    if (!isEmptyRow(r)) out.push(r);
  }
  if (at < 0) at = out.length;
  return [...out.slice(0, at), ...added, ...out.slice(at)];
}

/**
 * Rows that came from the same calculator. A row with no calculator mark (from a saved estimate)
 * counts when its description is one of the calculator's material names.
 */
export function fromSameCalculator(packs: Set<string>, names: Set<string>) {
  return (r: PlacedRow) => (r.pack ? packs.has(r.pack) : names.has(r.description.trim()));
}

type LineLike = { description: string; description_customer: string; quantity: string; price: string };

const lineKey = (r: LineLike) => {
  const text = (r.description_customer.trim() || r.description.trim()).toLowerCase().replace(/\s+/g, " ");
  const qty = typedNumber(r.quantity.trim() || "1");
  const price = typedNumber(r.price);
  return `${text}|${qty}|${price}`;
};

/**
 * Positions of lines that are exact repeats of an earlier line (same text, quantity and price),
 * so the owner can spot work that was added twice. The first copy is never counted.
 */
export function repeatedLines(rows: LineLike[]): number[] {
  const seen = new Set<string>();
  const out: number[] = [];
  rows.forEach((r, i) => {
    if (!r.description.trim() && !r.description_customer.trim()) return;
    const key = lineKey(r);
    if (seen.has(key)) out.push(i);
    else seen.add(key);
  });
  return out;
}

/**
 * Text for a built-in line (calculator material, quick-add, AI line). The owner reads it in the
 * app's language; the customer's copy is filled when the customer reads a different language.
 * English customers always get the English text, so "Translate" never has to redo those lines.
 */
export function builtInLine(es: string, en: string, appLang: "en" | "es", customerLang: "en" | "es") {
  const english = en.trim() || es;
  return {
    description: appLang === "en" ? english : es,
    description_customer: customerLang === "en" ? english : appLang === "en" ? es : "",
  };
}

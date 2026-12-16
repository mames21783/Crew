// Puts calculator or AI lines on an estimate without doubling up lines that are already there.
// Kept free of React so it can be unit tested.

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

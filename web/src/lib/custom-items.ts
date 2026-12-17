// The owner's own materials and line items (added on the prices screen).
// Each one belongs to a trade calculator ("pack"), and can go on an estimate
// from that calculator, from Quick add, or from the voice estimate.
// Kept free of server code so it can be unit tested.

import type { MaterialKind, TakeoffLine } from "./packs/types.ts";

export type CustomItem = {
  id: string;
  /** The calculator section it was added in, e.g. "painting". */
  pack: string;
  name: string;
  /** What the price is for, e.g. "gallon", "sq ft". May be empty. */
  unit: string;
  kind: MaterialKind;
  cents: number;
};

export const MAX_CUSTOM_ITEMS = 300;
export const CUSTOM_PREFIX = "custom:";
const KINDS: MaterialKind[] = ["material", "labor", "other"];

const clip = (s: unknown, max: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** Clean up a saved list: drops anything broken, so a bad row never breaks a page. */
export function readCustomItems(raw: unknown): CustomItem[] {
  if (!Array.isArray(raw)) return [];
  const out: CustomItem[] = [];
  const seen = new Set<string>();
  for (const x of raw.slice(0, MAX_CUSTOM_ITEMS)) {
    if (!x || typeof x !== "object") continue;
    const r = x as Record<string, unknown>;
    const id = clip(r.id, 40);
    const name = clip(r.name, 80);
    const cents = Number(r.cents);
    if (!id || seen.has(id) || !name || !Number.isFinite(cents) || cents < 0) continue;
    seen.add(id);
    out.push({
      id,
      pack: clip(r.pack, 40),
      name,
      unit: clip(r.unit, 20),
      kind: KINDS.includes(r.kind as MaterialKind) ? (r.kind as MaterialKind) : "material",
      cents: Math.round(Math.min(cents, 1_000_000_000)),
    });
  }
  return out;
}

export const cleanName = (s: unknown) => clip(s, 80);
export const cleanUnit = (s: unknown) => clip(s, 20);

/** How the item reads on an estimate line, e.g. "Trim paint (gallon)". */
export function customLabel(item: CustomItem): string {
  return item.unit ? `${item.name} (${item.unit})` : item.name;
}

export function newCustomId(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** A calculator line for the item. */
export function customLine(item: CustomItem, quantity: number): TakeoffLine | null {
  const q = Math.round(quantity * 100) / 100;
  if (!Number.isFinite(q) || q <= 0) return null;
  return { key: CUSTOM_PREFIX + item.id, quantity: q, unit_price_cents: item.cents, why: { es: "Tu precio", en: "Your price" } };
}

export function findCustom(key: string, items: CustomItem[]): CustomItem | undefined {
  return key.startsWith(CUSTOM_PREFIX) ? items.find((i) => i.id === key.slice(CUSTOM_PREFIX.length)) : undefined;
}

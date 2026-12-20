// Price check: warns the owner, before the customer sees it, when an estimate
// looks too cheap. Pure, so it can be tested. Three signals:
//  1. a line well under Cuadrix's typical price for that item (the calculator's
//     starting prices, set to real market prices),
//  2. a line well under what this owner usually charges for the same thing,
//  3. an owner who wins almost every estimate (a classic sign of pricing low).
// ZIP-level prices (published regional data, then anonymized Cuadrix averages)
// come later; see ROADMAP.md.

import { MATERIALS } from "./packs/index.ts";

export type CheckLine = { description: string; kind: string; quantity: number; unit_price_cents: number };
export type PriceFlag =
  | { kind: "below_typical"; line: string; yours: number; typical: number; pct: number }
  | { kind: "below_usual"; line: string; yours: number; usual: number; pct: number }
  | { kind: "zero"; line: string }
  | { kind: "wins_too_often"; won: number; decided: number };

/** Flag a line priced this far under typical (0.8 = 20% under). */
export const TYPICAL_FLOOR = 0.8;
/** ...or this far under the owner's own usual price. */
export const USUAL_FLOOR = 0.85;
/** Usual price needs at least this many past lines. */
export const MIN_HISTORY = 3;
/** "Wins too often": at least this share of decided estimates accepted, out of at least MIN_DECIDED. */
export const WIN_RATE = 0.85;
export const MIN_DECIDED = 8;

export const normName = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

let typical: Map<string, number> | null = null;
/** Cuadrix's typical price for a line Cuadrix itself names (Spanish or English), in cents. */
export function typicalCents(description: string): number | null {
  if (!typical) {
    typical = new Map();
    for (const m of Object.values(MATERIALS)) {
      if (m.cents > 0) {
        typical.set(normName(m.es), m.cents);
        typical.set(normName(m.en), m.cents);
      }
    }
  }
  return typical.get(normName(description)) ?? null;
}

/** The middle value. */
export function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

/** What the owner usually charges per line name, from past estimate lines (needs MIN_HISTORY each). */
export function usualPrices(past: { description: string; unit_price_cents: number }[]): Map<string, number> {
  const by = new Map<string, number[]>();
  for (const p of past) {
    if (!(p.unit_price_cents > 0)) continue;
    const k = normName(p.description);
    by.set(k, [...(by.get(k) ?? []), p.unit_price_cents]);
  }
  const out = new Map<string, number>();
  for (const [k, v] of by) if (v.length >= MIN_HISTORY) out.set(k, median(v));
  return out;
}

const pctUnder = (yours: number, ref: number) => Math.round((1 - yours / ref) * 100);

export function checkPrices(lines: CheckLine[], usual: Map<string, number>, record: { won: number; decided: number }): PriceFlag[] {
  const flags: PriceFlag[] = [];
  for (const l of lines) {
    const name = l.description.trim();
    if (!name || l.kind === "other" && /^(descuento|discount|depósito|deposit)/i.test(name)) continue;
    if (l.unit_price_cents === 0) { flags.push({ kind: "zero", line: name }); continue; }
    const t = typicalCents(name);
    if (t && l.unit_price_cents < t * TYPICAL_FLOOR) {
      flags.push({ kind: "below_typical", line: name, yours: l.unit_price_cents, typical: t, pct: pctUnder(l.unit_price_cents, t) });
      continue;
    }
    const u = usual.get(normName(name));
    if (u && l.unit_price_cents < u * USUAL_FLOOR) flags.push({ kind: "below_usual", line: name, yours: l.unit_price_cents, usual: u, pct: pctUnder(l.unit_price_cents, u) });
  }
  if (record.decided >= MIN_DECIDED && record.won / record.decided >= WIN_RATE) flags.push({ kind: "wins_too_often", ...record });
  return flags;
}

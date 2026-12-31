// Price check: warns the owner, before the customer sees it, when an estimate
// looks too cheap. Pure, so it can be tested. Three signals:
//  1. a line well under Cuadrix's typical price for that item (the calculator's
//     starting prices, set to real market prices),
//  2. a line well under what this owner usually charges for the same thing,
//  3. an owner who wins almost every estimate (a classic sign of pricing low).
// Typical prices are US averages. With the job's ZIP code, labor lines are
// adjusted to local pay (BLS wage data by metro area, see area-prices.ts);
// materials stay at the national price, since big stores price them about
// the same everywhere. Anonymized Cuadrix averages come later; see ROADMAP.md.

import { PACKS } from "./packs/index.ts";
import { AREAS, STATE_FACTOR, ZIP3_AREA } from "./area-prices.ts";

/** `label`: the line's name in the app's language, for the warning. `position`: which line it is, so its price can be changed from the warning. */
export type CheckLine = { position?: number; description: string; label?: string; kind: string; quantity: number; unit_price_cents: number };
export type PriceFlag =
  | { kind: "below_typical"; position?: number; line: string; yours: number; typical: number; pct: number; local: boolean }
  | { kind: "below_usual"; position?: number; line: string; yours: number; usual: number; pct: number }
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

/** Trades whose labor is closer to cleaning and landscaping pay rather than building-trades pay. */
const SERVICE_TRADES = new Set(["cleaning", "landscaping", "irrigation", "tree_service", "pressure_washing", "moving"]);

type Typical = { cents: number; labor: boolean; service: boolean };
let typical: Map<string, Typical> | null = null;
function typicalItem(description: string): Typical | null {
  if (!typical) {
    typical = new Map();
    for (const p of PACKS) {
      for (const m of Object.values(p.materials)) {
        if (m.cents <= 0) continue;
        const t = { cents: m.cents, labor: m.kind === "labor", service: SERVICE_TRADES.has(p.id) };
        typical.set(normName(m.es), t);
        typical.set(normName(m.en), t);
      }
    }
  }
  return typical.get(normName(description)) ?? null;
}

/** Local pay compared with the US median: building trades and cleaning/landscaping. */
export type Area = { name: string; build: number; service: number };

/** The pay area for a 5-digit ZIP: its metro or rural area, else its state. Null when unknown. */
export function areaForZip(zip: string | null | undefined, state?: string | null): Area | null {
  const code = zip && /^\d{5}$/.test(zip) ? ZIP3_AREA[zip.slice(0, 3)] : undefined;
  if (code && AREAS[code]) {
    const [name, build, service] = AREAS[code];
    return { name, build, service };
  }
  const s = state ? STATE_FACTOR[state] : undefined;
  return s ? { name: state!, build: s[0], service: s[1] } : null;
}

/** Cuadrix's typical price for a line Cuadrix itself names (Spanish or English), in cents.
 *  With an area, labor is scaled to local pay (rounded to the dollar). */
export function typicalCents(description: string, area?: Area | null): number | null {
  const t = typicalItem(description);
  if (!t) return null;
  if (!area || !t.labor) return t.cents;
  const f = t.service ? area.service : area.build;
  return Math.round((t.cents * f) / 100) * 100;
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

export function checkPrices(lines: CheckLine[], usual: Map<string, number>, record: { won: number; decided: number }, area?: Area | null): PriceFlag[] {
  const flags: PriceFlag[] = [];
  for (const l of lines) {
    const name = l.description.trim();
    if (!name || l.kind === "other" && /^(descuento|discount|depósito|deposit)/i.test(name)) continue;
    const line = l.label?.trim() || name;
    if (l.unit_price_cents === 0) { flags.push({ kind: "zero", line }); continue; }
    const t = typicalCents(name, area);
    if (t && l.unit_price_cents < t * TYPICAL_FLOOR) {
      const local = !!area && typicalItem(name)!.labor;
      flags.push({ kind: "below_typical", position: l.position, line, yours: l.unit_price_cents, typical: t, pct: pctUnder(l.unit_price_cents, t), local });
      continue;
    }
    const u = usual.get(normName(name));
    if (u && l.unit_price_cents < u * USUAL_FLOOR) flags.push({ kind: "below_usual", position: l.position, line, yours: l.unit_price_cents, usual: u, pct: pctUnder(l.unit_price_cents, u) });
  }
  if (record.decided >= MIN_DECIDED && record.won / record.decided >= WIN_RATE) flags.push({ kind: "wins_too_often", ...record });
  return flags;
}

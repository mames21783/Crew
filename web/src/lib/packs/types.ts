// A "trade pack" describes one trade's calculator as data: its materials, its
// rules of thumb, the measurements to ask for, and one formula. The calculator
// screen and (later) Claude's Spanish-to-estimate step are built from this, so
// adding a trade means adding one file to this folder.
//
// Files in this folder import each other with ".ts" endings so the tests run
// with plain `node --test`.

import { typedNumber } from "../money.ts";

export type Words = { es: string; en: string };
export type MaterialKind = "labor" | "material" | "other";

export type Material = Words & {
  kind: MaterialKind;
  /** Starting price in cents: a rough retail estimate, not a quote. */
  cents: number;
};

export type Setting = Words & { value: number };

/** Show a field only when another (choice) field has one of these values. */
export type ShowWhen = { field: string; values: string[] };

export type Field =
  | (Words & { id: string; type: "number"; value: number | null; help?: Words; placeholder?: string; showWhen?: ShowWhen })
  | (Words & { id: string; type: "choice"; value: string; options: (Words & { value: string })[]; showWhen?: ShowWhen })
  | (Words & { id: string; type: "check"; value: boolean; showWhen?: ShowWhen });

/** Whether a field applies, given the values typed so far. */
export function fieldVisible(pack: Pack, field: Field, values: Values): boolean {
  if (!field.showWhen) return true;
  const other = pack.fields.find((f) => f.id === field.showWhen!.field);
  const v = values[field.showWhen.field];
  const current = v === undefined || v === "" ? other?.value : v;
  return field.showWhen.values.includes(String(current));
}

export type Values = Record<string, number | string | boolean | null | undefined>;
export type PriceBook = Record<string, number>;
export type Settings = Record<string, number>;

export type TakeoffLine = {
  key: string;
  quantity: number;
  unit_price_cents: number;
  /** How the number was worked out, for the owner. */
  why: Words;
};

export type PackResult = {
  lines: TakeoffLine[];
  summary: Words;
  numbers: Record<string, number>;
  /** Sizes the formula had to work out because they weren't given, for the owner to check. */
  assumed?: Words[];
};

export type Pack = Words & {
  id: string;
  /** The business trade this pack belongs to (see config/trades.ts). */
  trade: string;
  materials: Record<string, Material>;
  settings: Record<string, Setting>;
  fields: Field[];
  /**
   * The sizes a voice estimate can't do without, as sets of fields: one full set is enough. Only for
   * calculators that would still price something without them (two gate posts for a fence of no length).
   */
  sizes?: string[][];
  /** True when the rest is still right without the size (shrubs, when only the mulch area is missing). */
  extrasStandAlone?: boolean;
  compute: (input: Inputs) => PackResult;
};

/** What a formula receives: read measurements, rules and prices safely. */
export type Inputs = {
  num: (id: string) => number;
  text: (id: string) => string;
  check: (id: string) => boolean;
  rule: (id: string) => number;
  /** Make a line with the owner's price (or the starting price). Zero quantities are dropped. */
  line: (key: string, quantity: number, why: Words) => TakeoffLine | null;
};

export const round2 = (n: number) => Math.round(n * 100) / 100;
export const fmt = (n: number) => String(round2(n));

/**
 * A room's ceiling: the size given, or length × width. When only the wall area is known, it's worked
 * out from a square room with those walls (`guessed`), so a ceiling never gets priced at zero.
 */
export function ceilingOf(given: number, length: number, width: number, wallSqft: number, height: number): { sqft: number; guessed: boolean } {
  if (given > 0) return { sqft: given, guessed: false };
  if (length > 0 && width > 0) return { sqft: length * width, guessed: false };
  const sqft = Math.round((wallSqft / (height || 8) / 4) ** 2);
  return { sqft, guessed: sqft > 0 };
}

export const ceilingGuess = (sqft: number): Words => ({
  es: `Techo de unos ${fmt(sqft)} pies² por cuarto, calculado de las paredes.`,
  en: `Ceiling of about ${fmt(sqft)} sq ft per room, worked out from the walls.`,
});

export const lines = (...all: (TakeoffLine | null)[]) => all.filter((l): l is TakeoffLine => l !== null);

export function priceOf(material: Material, key: string, book?: PriceBook | null): number {
  const v = book?.[key];
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : material.cents;
}

export function makeInputs(pack: Pack, values: Values, saved: Settings | null | undefined, book: PriceBook | null | undefined): Inputs {
  const fieldDefault = (id: string) => pack.fields.find((f) => f.id === id)?.value;
  const raw = (id: string) => (values[id] === undefined || values[id] === "" ? fieldDefault(id) : values[id]);
  return {
    num: (id) => {
      const n = typedNumber(String(raw(id) ?? ""));
      return Number.isFinite(n) && n > 0 ? n : 0;
    },
    text: (id) => String(raw(id) ?? ""),
    check: (id) => raw(id) === true || raw(id) === "true",
    rule: (id) => {
      const v = Number(saved?.[id]);
      return Number.isFinite(v) && v >= 0 && saved?.[id] !== undefined ? v : (pack.settings[id]?.value ?? 0);
    },
    line: (key, quantity, why) => {
      const material = pack.materials[key];
      if (!material) throw new Error(`Unknown material ${key} in pack ${pack.id}`);
      const q = round2(quantity);
      return q > 0 ? { key, quantity: q, unit_price_cents: priceOf(material, key, book), why } : null;
    },
  };
}

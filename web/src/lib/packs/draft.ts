// Turns Claude's reading of a job description into estimate lines.
// Claude only picks calculators and fills in measurements; every material
// quantity and price comes from the calculators and the owner's own prices.
// Kept free of server code so it can be unit tested.

import { MATERIALS, PACKS, getPack, runPack } from "./index.ts";
import { round2, type MaterialKind, type PriceBook, type Settings, type Values } from "./types.ts";
import { typedNumber } from "../money.ts";
import { customLabel, type CustomItem } from "../custom-items.ts";
import { builtInLine } from "../estimate-rows.ts";
import { asWholeLine, withUnit, type Per } from "../line-units.ts";
import { STANDARD_NOTE, emptyTitle, promisesEstimateLater } from "../estimate-words.ts";

export type DraftCalculator = { pack: string; values: { field: string; value: string }[]; /** The customer buys the materials: only the labor is charged. */ labor_only?: boolean;
  /** This piece of work in a few words, so it can be told apart from others with the same calculator. */
  es?: string;
  en?: string;
  /** The size the owner didn't give, as a short phrase: "the length of the fence". */
  missing?: string;
  /** The job is only the extras (a gate with no new fence), so no size is missing. */
  extras_only?: boolean;
};
export type DraftExtraLine = {
  kind: MaterialKind;
  es: string;
  en: string;
  quantity: number;
  /** What the quantity counts. */
  per?: Per;
  /** The size the owner didn't give, as a short phrase. */
  missing?: string;
  /** Only when the owner said a price. Null means the owner fills it in. */
  unit_price_dollars: number | null;
};
export type Draft = {
  title: string;
  calculators: DraftCalculator[];
  extra_lines: DraftExtraLine[];
  /** The owner's own items (from the prices screen) that the job uses, by id. */
  custom_items?: { id: string; quantity: number }[];
  /** Choices made for the owner, as short statements. */
  assumptions: string[];
  /** The one thing that keeps the job from being priced, or empty. */
  question: string;
  message: string;
};

export type DraftRow = {
  kind: MaterialKind;
  description: string;
  description_customer: string;
  quantity: string;
  price: string;
  /** The calculator the line came from, so a second run can replace it instead of adding it again. */
  pack?: string;
};

export type DraftResult = {
  rows: DraftRow[];
  title: string;
  message: string;
  assumptions: string[];
  /** At most one, and never again once the owner has been asked. Empty when there's nothing to ask. */
  question: string;
  /** One line per calculator used, in the app's language, e.g. "Cerca: 26 paneles, 27 postes". */
  summaries: string[];
};

const KINDS: MaterialKind[] = ["labor", "material", "other"];
const clip = (s: unknown, max: number) => String(s ?? "").trim().slice(0, max);

/** The one question, naming every size that's missing. Built here so it never gets forgotten. */
export function askForSizes(missing: string[], lang: "en" | "es"): string {
  const list = [...new Set(missing.map((m) => clip(m, 90).replace(/[\s.,;:?¿!]+$/, "")).filter(Boolean))].slice(0, 5);
  if (!list.length) return "";
  const last = list.pop()!;
  const all = list.length ? `${list.join(", ")} ${lang === "es" ? "y" : "and"} ${last}` : last;
  return `${lang === "es" ? "Solo me falta" : "I just need"}: ${all}.`;
}

/** Read one measurement the way the calculator screen would. Unknown or bad values are dropped. */
function readValue(packId: string, field: string, raw: string): Values[string] | undefined {
  const f = getPack(packId)?.fields.find((x) => x.id === field);
  if (!f) return undefined;
  const v = raw.trim();
  if (f.type === "number") {
    const n = typedNumber(v);
    return Number.isFinite(n) && n >= 0 && n < 1_000_000 ? n : undefined;
  }
  if (f.type === "check") {
    if (/^(true|s[ií]|yes|1)$/i.test(v)) return true;
    if (/^(false|no|0)$/i.test(v)) return false;
    return undefined;
  }
  return f.options.some((o) => o.value === v) ? v : undefined;
}

export function draftToRows(
  draft: Draft,
  customerLang: "en" | "es",
  prices: PriceBook,
  settings: Settings,
  /** What the owner said. A line keeps a price only if that number appears in it, so a guessed price never slips in. */
  sourceText?: string,
  customItems: CustomItem[] = [],
  /** The language the owner is using the app in. Built-in line names are shown in it. */
  appLang: "en" | "es" = "es",
  /** True when this estimate already had its one question. */
  asked = false,
): DraftResult {
  const said = new Set(
    (sourceText ?? "").replace(/(\d),(?=\d{3}\b)/g, "$1").match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [],
  );
  const rows: DraftRow[] = [];
  const summaries: string[] = [];
  const assumed: string[] = [];
  const used = new Set<string>();
  const missing: string[] = [];
  const seen = new Set<string>();
  const runs = draft.calculators.slice(0, 10);
  // The garage and the house can both use the painting calculator: the same material goes on one line.
  const addPriced = (row: DraftRow) => {
    const same = rows.find((r) => r.pack === row.pack && r.description === row.description && r.price && r.price === row.price);
    if (same) same.quantity = String(round2(Number(same.quantity) + Number(row.quantity)));
    else rows.push(row);
  };

  for (const calc of runs) {
    const pack = getPack(calc.pack);
    if (!pack) continue;
    used.add(pack.id);
    const values: Values = {};
    for (const { field, value } of calc.values) {
      const v = readValue(pack.id, field, String(value ?? ""));
      if (v !== undefined) values[field] = v;
    }
    const what = { es: clip(calc.es, 200) || pack.es, en: clip(calc.en, 200) || clip(calc.es, 200) || pack.en };
    const again = JSON.stringify([pack.id, what.en.toLowerCase(), Object.entries(values).sort()]);
    if (seen.has(again)) continue;
    seen.add(again);
    const result = runPack(pack, values, settings, prices);
    const has = (id: string) => Number(values[id]) > 0;
    const unsized = result.lines.length === 0
      || (Boolean(pack.sizes) && !calc.extras_only && !pack.sizes!.some((set) => set.every(has)));
    if (unsized) {
      // No size to go on: keep the work on the estimate for the owner to price, never drop it silently.
      rows.push({ kind: "labor", ...builtInLine(what.es, what.en, appLang, customerLang), quantity: "1", price: "", pack: pack.id });
      missing.push(clip(calc.missing, 90) || (appLang === "es" ? `el tamaño de esto: ${what.es}` : `the size of this: ${what.en}`));
      if (!pack.extrasStandAlone) continue;
    }
    assumed.push(...(result.assumed ?? []).map((a) => a[appLang]));
    if (!unsized) {
      const several = runs.filter((r) => r.pack === pack.id).length > 1;
      summaries.push(`${several ? what[appLang] : pack[appLang]}: ${result.summary[appLang]}`);
    }
    for (const l of result.lines) {
      const m = MATERIALS[l.key];
      if (calc.labor_only && m.kind === "material") continue;
      addPriced({
        kind: m.kind,
        ...builtInLine(m.es, m.en, appLang, customerLang),
        quantity: String(l.quantity),
        price: (l.unit_price_cents / 100).toFixed(2),
        pack: pack.id,
      });
    }
  }

  const usedOwn = new Set<string>();
  for (const x of (draft.custom_items ?? []).slice(0, 30)) {
    const item = customItems.find((i) => i.id === x.id);
    if (!item || usedOwn.has(item.id)) continue;
    usedOwn.add(item.id);
    const q = Number(x.quantity);
    rows.push({
      kind: item.kind,
      description: customLabel(item),
      description_customer: "",
      quantity: Number.isFinite(q) && q > 0 && q < 1_000_000 ? String(Math.round(q * 100) / 100) : "1",
      price: (item.cents / 100).toFixed(2),
      ...(item.pack && used.has(item.pack) ? { pack: item.pack } : {}),
    });
  }

  for (const x of draft.extra_lines.slice(0, 30)) {
    const es = clip(x.es, 500);
    if (!es) continue;
    const q = Number(x.quantity);
    const p = sourceText === undefined || said.has(Number(x.unit_price_dollars)) ? x.unit_price_dollars : null;
    // No size and no price: one line with one price, and the size goes in the question.
    const noSize = p === null && Boolean(clip(x.missing, 90));
    if (noSize) missing.push(clip(x.missing, 90));
    const unit = !noSize && x.per && x.per !== "job" && x.per !== "each" ? x.per : null;
    const en = clip(x.en, 480);
    const line = {
      ...builtInLine(unit ? withUnit(clip(es, 480), unit, "es") : es, unit && en ? withUnit(en, unit, "en") : en, appLang, customerLang),
      quantity: !noSize && x.per !== "job" && Number.isFinite(q) && q > 0 && q < 1_000_000 ? String(Math.round(q * 100) / 100) : "1",
      price: typeof p === "number" && Number.isFinite(p) && p >= 0 && p < 10_000_000 ? p.toFixed(2) : "",
    };
    // With no price yet, a size (200 sq ft) goes in the text and the owner types one price for the
    // line; otherwise "300" for the ceiling would be charged 200 times.
    rows.push({ kind: KINDS.includes(x.kind) ? x.kind : "labor", ...(unit && !line.price ? asWholeLine(line) : line) });
  }

  const title = clip(draft.title, 160);
  const message = clip(draft.message, 2000);
  return {
    rows,
    // Left empty, saving names the estimate after its main work.
    title: emptyTitle(title) ? "" : title,
    message: promisesEstimateLater(message) ? STANDARD_NOTE[appLang] : message,
    // Statements only: a question here would be one more thing to answer.
    assumptions: [...assumed, ...draft.assumptions.map((s) => clip(s, 200)).filter((s) => s && !/[?¿]/.test(s))].slice(0, 4),
    question: asked ? "" : askForSizes(missing, appLang) || clip(draft.question, 200),
    summaries,
  };
}

/** Every calculator and its measurements, for Claude's instructions. The same for every business, so it caches well. */
export function packCatalog(): string {
  return PACKS.map((p) => {
    const fields = p.fields.map((f) => {
      const only = f.showWhen ? ` [only when ${f.showWhen.field} is ${f.showWhen.values.join("/")}]` : "";
      const base = `  - ${f.id} (${f.en})${only}`;
      if (f.type === "number") return `${base}: number, default ${f.value ?? "none"}`;
      if (f.type === "check") return `${base}: true or false, default ${f.value}`;
      return `${base}: one of ${f.options.map((o) => `"${o.value}" (${o.en})`).join(", ")}; default "${f.value}"`;
    });
    return `pack "${p.id}" — ${p.en} (${p.es}), trade ${p.trade}\n${fields.join("\n")}`;
  }).join("\n\n");
}

/** The owner's own items, for Claude. Sent with each request (it differs per business). */
export function customCatalog(items: CustomItem[]): string {
  return items
    .slice(0, 150)
    .map((i) => `- id "${i.id}": ${JSON.stringify(customLabel(i))}, ${i.kind}, $${(i.cents / 100).toFixed(2)}${i.unit ? ` per ${i.unit}` : ""}${i.pack ? ` (${i.pack})` : ""}`)
    .join("\n");
}

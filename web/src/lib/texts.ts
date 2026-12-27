// Every estimate is kept in Spanish and English, so the owner reads it in the app's language
// and the customer reads it in theirs. Kept free of server code so it can be unit tested.

import { MATERIALS } from "./packs/index.ts";
import { LINE_TEMPLATES } from "../config/trades.ts";

export type Lang = "es" | "en";
export type LangTexts = { title: string; message: string; lines: string[] };
/** Both language versions of an estimate's title, message and lines (by line position). */
export type EstimateTexts = Partial<Record<Lang, LangTexts>>;

let names: Map<string, { es: string; en: string }> | null = null;
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** The Spanish and English names Cuadrix itself writes (calculator materials, quick-add lines). */
function builtInNames() {
  if (names) return names;
  names = new Map();
  const add = (w: { es: string; en: string }) => {
    names!.set(norm(w.es), w);
    names!.set(norm(w.en), w);
  };
  Object.values(MATERIALS).forEach(add);
  Object.values(LINE_TEMPLATES).flat().forEach(add);
  add({ es: "Depósito", en: "Deposit" });
  return names;
}

const DEPOSIT = /^(?:Depósito para empezar el trabajo \(total del trabajo: |Deposit to start the job \(job total: )(.+)\)$/;

/** A signed change order on an invoice, titled by Cuadrix ("Orden de cambio 1 · Presupuesto #12"). */
const CHANGE_ORDER = /^(?:Orden de cambio|Change order) (\d+) · (?:Presupuesto|Estimate) #(\d+)$/;

/** A line Cuadrix wrote itself, in the given language. Null for anything the owner wrote. */
export function builtInName(text: string, lang: Lang): string | null {
  const deposit = text.trim().match(DEPOSIT);
  if (deposit) {
    return lang === "es"
      ? `Depósito para empezar el trabajo (total del trabajo: ${deposit[1]})`
      : `Deposit to start the job (job total: ${deposit[1]})`;
  }
  const change = text.trim().match(CHANGE_ORDER);
  if (change) return lang === "es" ? `Orden de cambio ${change[1]} · Presupuesto #${change[2]}` : `Change order ${change[1]} · Estimate #${change[2]}`;
  return builtInNames().get(norm(text))?.[lang] ?? null;
}

type LineLike = { position: number; description: string; description_customer: string };

/** A line as the owner reads it in the app's language. */
export function ownerLine(item: LineLike, texts: EstimateTexts | null | undefined, lang: Lang, customerLang: Lang): string {
  const kept = texts?.[lang]?.lines?.[item.position]?.trim();
  if (kept) return kept;
  const known = builtInName(item.description, lang) ?? (item.description_customer ? builtInName(item.description_customer, lang) : null);
  if (known) return known;
  if (customerLang === lang && item.description_customer.trim()) return item.description_customer;
  return item.description;
}

/** An estimate's texts without its lines: for a deposit invoice, whose one line isn't the estimate's first line. */
export function withoutLines(texts: EstimateTexts | null | undefined): EstimateTexts {
  const out: EstimateTexts = {};
  for (const lang of ["es", "en"] as const) if (texts?.[lang]) out[lang] = { ...texts[lang]!, lines: [] };
  return out;
}

/**
 * A job's title in the app's language. A job made from an estimate keeps a copy of its title;
 * a title the owner changed afterwards stays as they wrote it.
 */
export function jobTitle(title: string, texts: EstimateTexts | null | undefined, lang: Lang): string {
  const copied = (["es", "en"] as const).some((l) => texts?.[l]?.title && norm(texts[l]!.title) === norm(title));
  return (copied && texts?.[lang]?.title.trim()) || title;
}

/** What the customer reads for a line. */
export const customerLine = (item: LineLike) => item.description_customer.trim() || item.description;

/** Title and message in the app's language, when Cuadrix has them; otherwise as saved. */
export function ownerWords(row: { title: string; message?: string }, texts: EstimateTexts | null | undefined, lang: Lang) {
  const t = texts?.[lang];
  return {
    title: t?.title?.trim() || row.title,
    message: row.message === undefined ? undefined : t?.message?.trim() || row.message,
  };
}

/** Reads stored texts, dropping anything malformed. */
export function readTexts(raw: unknown): EstimateTexts {
  const out: EstimateTexts = {};
  if (!raw || typeof raw !== "object") return out;
  for (const lang of ["es", "en"] as const) {
    const t = (raw as Record<string, unknown>)[lang] as Record<string, unknown> | undefined;
    if (!t || typeof t !== "object") continue;
    out[lang] = {
      title: String(t.title ?? ""),
      message: String(t.message ?? ""),
      lines: Array.isArray(t.lines) ? t.lines.map((l) => String(l ?? "")) : [],
    };
  }
  return out;
}

/** True when both languages are there for every line. */
export const textsComplete = (texts: EstimateTexts, lineCount: number) =>
  (["es", "en"] as const).every((l) => texts[l] && texts[l]!.lines.length === lineCount);

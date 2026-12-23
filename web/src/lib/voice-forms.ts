// What the owner said, put into a form, and how the app says it back.
// Kept free of server and browser code so it can be unit tested.
import { formatPhone } from "./phone.ts";
import { spokenMoney } from "./speakable.ts";
import { builtInLine, isEmptyRow } from "./estimate-rows.ts";
import { customLabel, type CustomItem } from "./custom-items.ts";
import { parseMoney } from "./money.ts";

type Lang = "es" | "en";

// ---------- Adding or fixing a customer ----------

/** Empty text means the owner didn't say it: leave that box alone. */
export type HeardCustomer = { name: string; phone: string; address: string; email: string; language: "" | Lang; source: string; notes: string };

/** "9 1 4, 5 5 5, 0 1 1 1": digit by digit, so a wrong one is heard. */
export function spokenPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  const groups = digits.length === 10 ? [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)] : [digits];
  return groups.map((g) => g.split("").join(" ")).join(", ");
}

/** Tidy what the AI understood: a readable phone, and no email that isn't one. */
export function cleanHeard(h: HeardCustomer, sources: readonly string[]): HeardCustomer {
  const clip = (s: string, max: number) => s.trim().slice(0, max);
  const email = clip(h.email, 200).replace(/\s+/g, "").toLowerCase();
  return {
    name: clip(h.name, 120),
    phone: /\d/.test(h.phone) ? formatPhone(clip(h.phone, 40)) : "",
    address: clip(h.address, 300),
    email: /^[^@]+@[^@]+\.[^@.]+$/.test(email) ? email : "",
    language: h.language,
    source: sources.includes(h.source) ? h.source : "",
    notes: clip(h.notes, 1000),
  };
}

/** Said after filling the form in: what was understood, what's missing, and what to do next. */
export function customerReadback(h: HeardCustomer, nameNow: string, lang: Lang): string[] {
  const es = lang === "es";
  const out: string[] = [];
  if (h.name) out.push(es ? `Nombre: ${h.name}.` : `Name: ${h.name}.`);
  if (h.phone) {
    out.push(es ? `Teléfono: ${spokenPhone(h.phone)}.` : `Phone: ${spokenPhone(h.phone)}.`);
    if (h.phone.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "").length !== 10) {
      out.push(es ? "A ese número le faltan o le sobran dígitos. Dilo otra vez." : "That number doesn't have 10 digits. Say it again.");
    }
  }
  if (h.address) out.push(es ? `Dirección: ${h.address}.` : `Address: ${h.address}.`);
  if (h.email) out.push(es ? `Correo: ${h.email}.` : `Email: ${h.email}.`);
  if (h.language) out.push(es ? `Habla ${h.language === "es" ? "español" : "inglés"}.` : `Speaks ${h.language === "es" ? "Spanish" : "English"}.`);
  if (h.notes) out.push(es ? `Nota: ${h.notes}.` : `Note: ${h.notes}.`);
  if (!out.length) return [es ? "No entendí los datos del cliente. Dilo otra vez." : "I didn't catch the customer's details. Say it again."];
  if (!h.name && !nameNow.trim()) out.push(es ? "Falta el nombre." : "The name is still missing.");
  else out.push(es ? "Si está bien, toca Guardar. Si no, toca Hablar y di qué cambiar." : "If that's right, tap Save. If not, tap Talk and say what to fix.");
  return out;
}

// ---------- Changing an estimate ----------

export type LineRow = {
  key: number;
  kind: "labor" | "material" | "other";
  description: string;
  description_customer: string;
  quantity: string;
  price: string;
};

export type LineChange = {
  action: "update" | "remove" | "add";
  /** The line's number in the list the AI was given, from 1. */
  line: number | null;
  /** One of the owner's own items, by id (only when adding). */
  own_item: string | null;
  kind: "labor" | "material" | "other" | null;
  es: string | null;
  en: string | null;
  quantity: number | null;
  unit_price_dollars: number | null;
};

export type EstimateChange = {
  lines: LineChange[];
  title: string | null;
  discount: { kind: "percent" | "amount"; value: number } | null;
  tax_percent: number | null;
  /** A short question when the owner's words can't be turned into a change. */
  unclear: string;
};

const okNumber = (n: number | null, max: number): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0 && n < max;
const trimNumber = (n: number) => String(Math.round(n * 100) / 100);

/**
 * Puts the changes on the lines. `keys` are the rows the AI saw, in order, so a line
 * the owner touched meanwhile is still the right one. `said` tells the owner what
 * happened, one sentence each; empty when nothing changed.
 */
export function applyLineChanges<T extends LineRow>(
  rows: T[],
  keys: number[],
  changes: LineChange[],
  o: { lang: Lang; customerLang: Lang; customItems: CustomItem[]; make: () => T },
): { rows: T[]; said: string[] } {
  const es = o.lang === "es";
  let out = [...rows];
  const said: string[] = [];
  const nameOf = (r: LineRow) => (r.description.trim() || r.description_customer.trim()).split("\n")[0];
  const facts = (r: LineRow, only?: { quantity: boolean; price: boolean }) => {
    const parts: string[] = [];
    if ((!only || only.quantity) && !(r.quantity === "1" && !only)) parts.push(es ? `cantidad ${r.quantity}` : `quantity ${r.quantity}`);
    const cents = parseMoney(r.price);
    if ((!only || only.price) && cents !== null) parts.push(es ? `precio ${spokenMoney(cents, "es")}` : `price ${spokenMoney(cents, "en")}`);
    return parts.length ? `: ${parts.join(", ")}` : "";
  };

  for (const c of changes.slice(0, 40)) {
    if (c.action === "add") {
      const own = c.own_item ? o.customItems.find((i) => i.id === c.own_item) : undefined;
      const esText = (c.es ?? "").trim().slice(0, 500);
      const enText = (c.en ?? "").trim().slice(0, 500);
      if (!own && !esText && !enText) continue;
      const row: T = {
        ...o.make(),
        kind: own?.kind ?? c.kind ?? "labor",
        ...(own ? { description: customLabel(own), description_customer: "" } : builtInLine(esText || enText, enText, o.lang, o.customerLang)),
        quantity: okNumber(c.quantity, 1_000_000) && c.quantity > 0 ? trimNumber(c.quantity) : "1",
        price: okNumber(c.unit_price_dollars, 10_000_000) ? c.unit_price_dollars.toFixed(2) : own ? (own.cents / 100).toFixed(2) : "",
      };
      out = [...out.filter((r) => !isEmptyRow(r)), row];
      said.push(es ? `Agregué ${nameOf(row)}${facts(row)}.` : `Added ${nameOf(row)}${facts(row)}.`);
      if (!row.price) said.push(es ? `Falta el precio de ${nameOf(row)}.` : `${nameOf(row)} still needs a price.`);
      continue;
    }
    const key = c.line === null ? undefined : keys[c.line - 1];
    const before = out.find((r) => r.key === key);
    if (!before) continue;
    if (c.action === "remove") {
      out = out.filter((r) => r.key !== key);
      said.push(es ? `Quité ${nameOf(before)}.` : `Removed ${nameOf(before)}.`);
      continue;
    }
    const after = { ...before };
    const newText = [c.es, c.en].some((s) => s?.trim());
    if (newText) Object.assign(after, builtInLine((c.es || c.en)!.trim().slice(0, 500), (c.en ?? "").trim().slice(0, 500), o.lang, o.customerLang));
    if (c.kind) after.kind = c.kind;
    if (okNumber(c.quantity, 1_000_000) && c.quantity > 0) after.quantity = trimNumber(c.quantity);
    if (okNumber(c.unit_price_dollars, 10_000_000)) after.price = c.unit_price_dollars.toFixed(2);
    const quantity = Number(after.quantity) !== Number(before.quantity || "1");
    const price = parseMoney(after.price) !== parseMoney(before.price);
    if (!quantity && !price && after.description === before.description && after.kind === before.kind) continue;
    out = out.map((r) => (r.key === key ? after : r));
    if (after.description !== before.description) said.push(es ? `Cambié ${nameOf(before)} a ${nameOf(after)}.` : `Changed ${nameOf(before)} to ${nameOf(after)}.`);
    if (quantity || price) said.push(`${nameOf(after)}${facts(after, { quantity, price })}.`);
  }
  return { rows: out.length ? out : [o.make()], said };
}

// ---------- Answering "which customer?" ----------

const plainWords = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/** The customer whose name was said, or null when none or more than one fits. */
export function customerSaid<T extends { name: string }>(text: string, customers: T[]): T | null {
  const said = new Set(plainWords(text));
  const scored = customers.map((c) => {
    const name = plainWords(c.name);
    return { c, hits: name.filter((w) => w.length > 1 && said.has(w)).length, of: name.length };
  }).filter((s) => s.hits > 0);
  const most = Math.max(0, ...scored.map((s) => s.hits));
  let best = scored.filter((s) => s.hits === most);
  // "Ana López" fits Ana López better than Ana López Ruiz.
  if (best.length > 1) best = best.filter((s) => s.hits === s.of);
  return best.length === 1 ? best[0].c : null;
}

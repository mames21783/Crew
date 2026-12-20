// Builds Cuadrix customers and price-list items from a mapped table,
// and finds the ones the owner already has.

import { CUSTOMER_SOURCES, type CustomerSource } from "../../config/sources.ts";
import { formatPhone } from "../phone.ts";
import { norm, type Mapping, type Table } from "./table.ts";

export const MAX_IMPORT_CUSTOMERS = 3000;

export type CustomerDraft = {
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  source: CustomerSource;
};

/** Words for the extra details that go into a customer's notes. */
export type NoteLabels = { company: string; otherPhone: string; tags: string; otherEmail: string };

const clip = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max);
const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/i;

function cell(row: string[], mapping: Mapping, field: keyof Mapping): string {
  const col = mapping[field];
  return col === undefined || col < 0 ? "" : (row[col] ?? "").trim();
}

export function guessSource(text: string): CustomerSource {
  const t = norm(text);
  if (!t) return "";
  if (/refer|referido|recomend|friend|amigo|word of mouth|neighbor|vecino/.test(t)) return "referral";
  if (/repeat|return|existing|previous|regular|otra vez/.test(t)) return "repeat";
  if (/facebook|\bfb\b|instagram|meta/.test(t)) return "facebook";
  if (/google|search|web|website|yelp|angi|thumbtack|home ?advisor/.test(t)) return (/google|search|web|website/.test(t) ? "google" : "other");
  if (/nextdoor/.test(t)) return "nextdoor";
  if (/sign|yard sign|letrero|truck|camioneta|flyer|volante/.test(t)) return "sign";
  return (CUSTOMER_SOURCES as readonly string[]).includes(t) ? (t as CustomerSource) : "other";
}

function splitEmails(raw: string): string[] {
  return raw.split(/[\s,;]+/).map((e) => e.trim()).filter(Boolean);
}

export function buildCustomers(table: Table, mapping: Mapping, labels: NoteLabels): CustomerDraft[] {
  const out: CustomerDraft[] = [];
  for (const row of table.rows) {
    const get = (f: keyof Mapping) => cell(row, mapping, f);
    const person = [get("first"), get("last")].filter(Boolean).join(" ");
    const company = get("company");
    const emails = splitEmails(get("email"));
    const goodEmail = emails.find((e) => EMAIL.test(e)) ?? "";
    const mobile = get("mobile");
    const phone = get("phone");
    const mainPhone = mobile || phone;
    const name = get("name") || person || company || goodEmail || mainPhone;
    if (!name) continue;

    const street = [get("street"), get("street2")].filter(Boolean).join(", ");
    const cityLine = [get("city"), [get("state"), get("zip")].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    // A "full address" column may already hold the city.
    const city = norm(get("city"));
    const address = street && city && norm(street).includes(city) ? street : [street, cityLine].filter(Boolean).join(", ");

    const notes: string[] = [];
    if (get("notes")) notes.push(get("notes"));
    if (company && company !== name) notes.push(`${labels.company}: ${company}`);
    if (mobile && phone && phone.replace(/\D/g, "") !== mobile.replace(/\D/g, "")) notes.push(`${labels.otherPhone}: ${formatPhone(phone)}`);
    const otherEmails = emails.filter((e) => e !== goodEmail);
    if (otherEmails.length) notes.push(`${labels.otherEmail}: ${otherEmails.join(", ")}`);
    if (get("tags")) notes.push(`${labels.tags}: ${get("tags")}`);

    out.push({
      name: clip(name, 120),
      phone: clip(mainPhone ? formatPhone(mainPhone) : "", 40),
      email: goodEmail.length <= 200 ? goodEmail.toLowerCase() : "",
      address: clip(address, 300),
      notes: notes.join("\n").slice(0, 2000),
      source: guessSource(get("source")),
    });
    if (out.length >= MAX_IMPORT_CUSTOMERS) break;
  }
  return out;
}

/** Ways to recognize the same customer: phone, email, or name + address. */
export function customerKeys(c: { name: string; phone: string; email: string; address: string }): string[] {
  const keys: string[] = [];
  const digits = c.phone.replace(/\D/g, "");
  if (digits.length >= 7) keys.push(`p:${digits.slice(-10)}`);
  if (c.email) keys.push(`e:${c.email.trim().toLowerCase()}`);
  // Two "John Smith"s with different phones are different people; only match
  // on the name when it's all we know about one of them.
  if (!digits && !c.email) keys.push(`n:${norm(c.name)}|${norm(c.address)}`);
  return keys;
}

/** Splits drafts into new ones and ones already in the app (or twice in the file). */
export function splitDuplicates<T extends CustomerDraft>(drafts: T[], existing: { name: string; phone: string; email: string; address: string }[]) {
  const seen = new Set<string>();
  const seenNames = new Map<string, number>();
  const nameKey = (c: { name: string; address: string }) => `n:${norm(c.name)}|${norm(c.address)}`;
  for (const c of existing) {
    customerKeys(c).forEach((k) => seen.add(k));
    seenNames.set(nameKey(c), 1);
  }
  const fresh: T[] = [];
  const dupes: T[] = [];
  for (const d of drafts) {
    const keys = customerKeys(d);
    const bare = !d.phone.replace(/\D/g, "") && !d.email;
    const dup = keys.some((k) => seen.has(k)) || (bare && seenNames.has(nameKey(d)));
    if (dup) { dupes.push(d); continue; }
    keys.forEach((k) => seen.add(k));
    seenNames.set(nameKey(d), 1);
    fresh.push(d);
  }
  return { fresh, dupes };
}

// ---------- Price list ----------

export type PriceDraft = { name: string; unit: string; cents: number; kind: "material" | "labor" | "other" };

/** Cents from a price cell: "$1,234.50", "45", "45.5", "1.234,50", "$ 12". Null if not a price. */
export function priceCents(raw: string): number | null {
  let s = raw.replace(/[^\d.,-]/g, "");
  if (!s || s.startsWith("-")) return null;
  // "1.234,50" or "12,5" (comma as decimal point)
  if (/,\d{1,2}$/.test(s) && !/\.\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  if (!/^\d{1,7}(\.\d+)?$/.test(s)) return null;
  return Math.round(parseFloat(s) * 100);
}

function kindOf(text: string): PriceDraft["kind"] {
  const t = norm(text);
  if (/labor|labour|service|servicio|mano de obra|install|instalacion|hour|hora/.test(t)) return "labor";
  if (/fee|cargo|discount|descuento|other|otro|permit|permiso|dump|disposal/.test(t)) return "other";
  return "material";
}

export function buildPrices(table: Table, mapping: Mapping): PriceDraft[] {
  const out: PriceDraft[] = [];
  const seen = new Set<string>();
  for (const row of table.rows) {
    const get = (f: keyof Mapping) => cell(row, mapping, f);
    const name = clip(get("item") || get("description"), 80);
    const cents = priceCents(get("price"));
    if (!name || cents === null) continue;
    const key = norm(name);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name, unit: clip(get("unit"), 20), cents: Math.min(cents, 1_000_000_000), kind: kindOf(`${get("type")} ${name}`) });
  }
  return out;
}

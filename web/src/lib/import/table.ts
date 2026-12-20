// Turns any exported file (Jobber, Housecall Pro, Square, QuickBooks, Google or
// phone contacts, a spreadsheet) into Cuadrix customers or price-list items.
// No app's column names are hard-coded: each column is matched by what its
// heading says, in English or Spanish, so files from other apps work too.
// Kept free of browser and server code so it can be unit tested.

import { parseCsv } from "./csv.ts";
import { looksLikeVcard, parseVcards } from "./vcard.ts";
import { looksLikeOldExcel, looksLikeZip, readXlsx } from "./xlsx.ts";

export const CUSTOMER_FIELDS = ["name", "first", "last", "company", "mobile", "phone", "email", "street", "street2", "city", "state", "zip", "notes", "tags", "source"] as const;
export const PRICE_FIELDS = ["item", "description", "price", "unit", "type"] as const;
export type CustomerField = (typeof CUSTOMER_FIELDS)[number];
export type PriceField = (typeof PRICE_FIELDS)[number];
export type Field = CustomerField | PriceField;
/** Which column (0-based) feeds each field; -1 = none. */
export type Mapping = Partial<Record<Field, number>>;
export type Kind = "customers" | "prices";

export type Table = { headers: string[]; rows: string[][] };

/** Lower case, no accents, only letters and digits separated by single spaces. */
export function norm(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

type Rule = [RegExp, number];
const NOT_DETAIL = /\b(type|label|kind|tipo|opt|subscri|marketing|verified|status|preferred|primary contact)\b/;

const RULES: Record<Field, Rule[]> = {
  // Customers
  name: [
    [/^(display |full |customer |client |contact |billing )?name$/, 10],
    [/^(customer|client|contact|cliente|nombre|nombre completo|nombre del cliente)$/, 10],
    [/\b(customer|client|contact) (full |display )?name\b/, 9],
    [/\bnombre\b/, 5],
  ],
  first: [[/\b(first|given)( ?name)?\b/, 10], [/\bnombre de pila\b/, 10]],
  last: [[/\b(last|family|sur) ?name\b/, 10], [/^(last|surname)$/, 10], [/\bapellidos?\b/, 10]],
  company: [[/\b(company|business|organization|organisation|org|empresa|compania|negocio)( name)?\b/, 8]],
  mobile: [[/\b(mobile|cell|cellphone|celular|movil)\b/, 9]],
  phone: [[/\b(phone|telephone|tel|telefono|phone number|main phone)\b/, 7]],
  email: [[/\b(e ?mail|correo)\b/, 9]],
  street: [
    [/\b(service|property|job|site|work) (street|address)/, 9],
    [/\b(street|address 1|address line 1|address1|street address|calle|direccion)\b/, 7],
    [/\baddress\b/, 6],
    [/\b(billing|mailing) (street|address)/, 5],
  ],
  street2: [[/\b(address 2|address line 2|street 2|address2|street2|apt|apartment|suite)\b/, 9]],
  city: [[/\b(city|town|ciudad|locality|municipality)\b/, 9]],
  state: [[/\b(state|province|estado|provincia)\b/, 9]],
  zip: [[/\b(zip|zipcode|postal|postcode|codigo postal)\b/, 9]],
  notes: [[/\b(notes?|comments?|notas?|comentarios?|memo|description)\b/, 6]],
  tags: [[/\b(tags?|labels?|etiquetas?|groups?|customer type|client type|segment)\b/, 6]],
  source: [[/\b(lead source|referral source|source|how did|heard|origen|fuente|como te encontro)\b/, 8]],
  // Price list
  item: [
    [/^(name|item|item name|product|service|product service|products services|product or service|line item|title|nombre|producto|servicio|articulo)$/, 10],
    [/\b(item|product|service|material) name\b/, 9],
    [/\bname\b/, 4],
  ],
  description: [[/\b(description|descripcion|details|detalle)\b/, 8]],
  price: [
    [/\b(unit price|sales price|selling price|sale price|price|rate|precio|default price|price each)\b/, 9],
    [/\b(amount|monto)\b/, 5],
    [/\b(unit cost|cost|costo)\b/, 3],
  ],
  unit: [[/\b(unit of measure|uom|unidad|measure|unit)\b/, 8]],
  type: [[/\b(type|category|kind|tipo|categoria|item type)\b/, 6]],
};

const CONTACT_DETAIL_FIELDS = new Set<Field>(["mobile", "phone", "email", "street", "street2", "city", "state", "zip", "name", "first", "last"]);
const PRICE_BLOCK = /\b(price|cost|rate|precio|costo)\b/;

function score(field: Field, header: string): number {
  const h = norm(header);
  if (!h) return 0;
  if (CONTACT_DETAIL_FIELDS.has(field) && NOT_DETAIL.test(h)) return 0;
  if (field === "unit" && PRICE_BLOCK.test(h)) return 0;
  if ((field === "name" || field === "item") && /\b(company|business|first|last|given|family|user|file|category)\b/.test(h)) return 0;
  if (field === "street" && /\b(2|line 2|city|state|zip|postal|country|email|e mail)\b/.test(h)) return 0;
  if (field === "notes" && /\b(private|internal)\b/.test(h)) return 3;
  let best = 0;
  for (const [re, s] of RULES[field]) if (re.test(h)) best = Math.max(best, s);
  return best;
}

export function fieldsFor(kind: Kind): readonly Field[] {
  return kind === "customers" ? CUSTOMER_FIELDS : PRICE_FIELDS;
}

/** Best column for each field. A column feeds at most one field. */
export function guessMapping(headers: string[], kind: Kind): Mapping {
  const fields = fieldsFor(kind);
  const pairs: { field: Field; col: number; s: number }[] = [];
  headers.forEach((h, col) => fields.forEach((field) => {
    const s = score(field, h);
    if (s > 0) pairs.push({ field, col, s });
  }));
  // Highest scores first; on a tie, the earlier column wins.
  pairs.sort((a, b) => b.s - a.s || a.col - b.col);
  const mapping: Mapping = {};
  const used = new Set<number>();
  for (const p of pairs) {
    if (mapping[p.field] !== undefined || used.has(p.col)) continue;
    mapping[p.field] = p.col;
    used.add(p.col);
  }
  return mapping;
}

function knownCount(row: string[]): number {
  return row.filter((h) => [...CUSTOMER_FIELDS, ...PRICE_FIELDS].some((f) => score(f, h) >= 6)).length;
}

/** Some exports (QuickBooks reports) put a title and date above the headings. */
export function toTable(rows: string[][]): Table {
  let headerAt = 0;
  let best = -1;
  rows.slice(0, 15).forEach((r, i) => {
    const n = knownCount(r);
    if (n > best) { best = n; headerAt = i; }
  });
  const headers = (rows[headerAt] ?? []).map((h) => h.trim());
  const width = Math.max(headers.length, ...rows.slice(headerAt + 1).map((r) => r.length));
  while (headers.length < width) headers.push("");
  const body = rows.slice(headerAt + 1).filter((r) => {
    // Drop QuickBooks-style "TOTAL" rows and repeated header rows.
    const first = norm(r.find((c) => c) ?? "");
    return !/^total\b/.test(first) && r.join("|") !== headers.join("|");
  });
  return { headers, rows: body };
}

/** Customers unless the file has prices and no phone or email column. */
export function guessKind(headers: string[]): Kind {
  const has = (f: Field) => headers.some((h) => score(f, h) >= 6);
  return has("price") && !has("phone") && !has("mobile") && !has("email") ? "prices" : "customers";
}

const APPS: [RegExp, string][] = [
  [/jobber/, "Jobber"],
  [/housecall|hcp/, "Housecall Pro"],
  [/servicetitan/, "ServiceTitan"],
  [/square/, "Square"],
  [/quickbooks|qbo|intuit/, "QuickBooks"],
  [/joist/, "Joist"],
  [/workiz/, "Workiz"],
  [/markate/, "Markate"],
  [/yardbook/, "Yardbook"],
  [/thryv/, "Thryv"],
];

/** The app the file most likely came from, for the "Imported from" note. Empty if unknown. */
export function guessApp(fileName: string, headers: string[]): string {
  const f = norm(fileName);
  for (const [re, name] of APPS) if (re.test(f)) return name;
  const h = headers.map(norm);
  if (h.some((x) => /^phone 1 value$/.test(x)) || h.includes("given name")) return "Google Contacts";
  if (h.some((x) => /square customer id|reference id/.test(x))) return "Square";
  if (/\bvcf\b/.test(f)) return "contacts";
  return "";
}

export type ReadResult =
  | { ok: true; table: Table }
  | { ok: false; reason: "oldExcel" | "empty" | "unreadable" };

/** Reads a file's bytes into a table, whatever the format. */
export async function readFile(bytes: Uint8Array): Promise<ReadResult> {
  if (looksLikeOldExcel(bytes)) return { ok: false, reason: "oldExcel" };
  let rows: string[][];
  try {
    if (looksLikeZip(bytes)) rows = await readXlsx(bytes);
    else {
      let text = new TextDecoder("utf-8").decode(bytes);
      // Older Windows exports aren't UTF-8; accents would come out as "�".
      if (text.includes("\uFFFD")) text = new TextDecoder("windows-1252").decode(bytes);
      rows = looksLikeVcard(text) ? parseVcards(text) : parseCsv(text);
    }
  } catch {
    return { ok: false, reason: "unreadable" };
  }
  const table = toTable(rows);
  if (!table.rows.length || table.headers.every((h) => !h)) return { ok: false, reason: "empty" };
  return { ok: true, table };
}

// What a line's quantity counts and what its price is for. The unit lives at the end of the line's
// text, "Painting labor (per sq ft)", so the owner and the customer both read it.
// Kept free of React so it can be unit tested.
import { formatMoney, lineTotal, parseMoney, parseQuantity } from "./money.ts";

type Lang = "es" | "en";
type Name = { one: string; many: string };

/** Units for lines the AI writes. "job" is one price for all of it; "each" counts things. */
export const UNITS = {
  sq_ft: { es: { one: "pie²", many: "pies²" }, en: { one: "sq ft", many: "sq ft" } },
  linear_ft: { es: { one: "pie lineal", many: "pies lineales" }, en: { one: "linear ft", many: "linear ft" } },
  room: { es: { one: "cuarto", many: "cuartos" }, en: { one: "room", many: "rooms" } },
  hour: { es: { one: "hora", many: "horas" }, en: { one: "hour", many: "hours" } },
} satisfies Record<string, Record<Lang, Name>>;
export const PER = ["job", "each", "sq_ft", "linear_ft", "room", "hour"] as const;
export type Per = (typeof PER)[number];

const NAMES: Name[] = [
  ...Object.values(UNITS).flatMap((u) => [u.es, u.en]),
  { one: "pie cuadrado", many: "pies cuadrados" }, { one: "pie", many: "pies" }, { one: "visita", many: "visitas" }, { one: "visit", many: "visits" },
];
const UNIT = /\s*\((?:per|por)\s+([^()]+)\)\s*$/i;

/** "sq ft" from "Painting labor (per sq ft)"; empty when the text doesn't say. */
export const unitOf = (text: string) => UNIT.exec(text)?.[1].trim() ?? "";

/** "200 sq ft", "2 rooms". A unit we have no plural for reads "3 × ton". */
export function amount(quantity: number, unit: string): string {
  const name = NAMES.find((n) => n.one === unit.toLowerCase());
  return name ? `${quantity} ${quantity === 1 ? name.one : name.many}` : `${quantity} × ${unit}`;
}

/** Puts the unit on a line's text: "Paint trim (per room)". */
export const withUnit = (text: string, per: keyof typeof UNITS, lang: Lang) =>
  unitOf(text) ? text : `${text.trim()} (${lang === "es" ? "por" : "per"} ${UNITS[per][lang].one})`;

/** The text of a line that now has one price for all of it: the size stays, "Paint trim (80 linear ft)". */
export function wholeText(text: string, quantity: number): string {
  if (!text.trim() || quantity === 1) return text;
  const unit = unitOf(text);
  return `${text.replace(UNIT, "").trim()} (${unit ? amount(quantity, unit) : `×${quantity}`})`;
}

type Line = { description: string; description_customer: string; quantity: string; price: string };

/** Turns "200 at $1.50 each" into one line with one price; the total stays the same. */
export function asWholeLine(l: Line): Line {
  const quantity = parseQuantity(l.quantity || "1") ?? 1;
  const cents = parseMoney(l.price);
  return {
    description: wholeText(l.description, quantity),
    description_customer: wholeText(l.description_customer, quantity),
    quantity: "1",
    price: cents === null ? "" : (lineTotal(quantity, cents) / 100).toFixed(2),
  };
}

/** "200 sq ft × $1.50", shown next to a line's total. Empty for a quantity of 1 or with no price yet. */
export function lineMath(l: Line, lang: Lang): string {
  const quantity = parseQuantity(l.quantity || "1");
  const cents = parseMoney(l.price);
  if (quantity === null || cents === null || quantity === 1) return "";
  const unit = unitOf(l.description);
  return `${unit ? amount(quantity, unit) : quantity} × ${formatMoney(cents, lang)}`;
}

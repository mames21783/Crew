// The materials on an estimate, as a list to take to (or send to) the store.
// Pure, so it can be tested. Home Depot and Lowe's give apps no way to fill a
// cart, so the list goes out as a text the owner sends from their own phone.

export type Lang = "es" | "en";
export type ShopItem = { kind: string; quantity: number; unit_price_cents: number; es: string; en: string };
export type ShopLine = { key: string; quantity: number; cents: number; es: string; en: string };

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Material lines only, the same thing on two lines added together, in estimate order. */
export function shoppingLines(items: ShopItem[]): ShopLine[] {
  const out = new Map<string, ShopLine>();
  for (const i of items) {
    if (i.kind !== "material" || !(i.quantity > 0)) continue;
    const key = norm(i.en || i.es);
    if (!key) continue;
    const line = out.get(key);
    const cents = Math.round(i.quantity * i.unit_price_cents);
    if (line) {
      line.quantity = round2(line.quantity + i.quantity);
      line.cents += cents;
    } else out.set(key, { key, quantity: round2(i.quantity), cents, es: i.es || i.en, en: i.en || i.es });
  }
  return [...out.values()];
}

export const formatQty = (n: number, lang: Lang) =>
  n.toLocaleString(lang === "es" ? "es-US" : "en-US", { maximumFractionDigits: 2 });

/** The text that goes to the store (or to a helper), in the chosen language. */
export function shoppingText(lines: ShopLine[], lang: Lang, v: { business: string; job: string; address?: string }): string {
  const head = lang === "es" ? `Lista de materiales de ${v.business}` : `Materials list from ${v.business}`;
  const body = lines.map((l) => `• ${formatQty(l.quantity, lang)} × ${l[lang]}`).join("\n");
  const job = v.job ? `\n${lang === "es" ? "Trabajo" : "Job"}: ${v.job}` : "";
  const deliver = v.address ? `\n${lang === "es" ? "Entregar en" : "Deliver to"}: ${v.address}` : "";
  return `${head}${job}\n\n${body}${deliver}`;
}

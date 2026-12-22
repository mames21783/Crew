import { formatDay } from "./dates.ts";
import { spokenMoney } from "./speakable.ts";

// What the "Listen" button says on the customer's estimate and invoice pages, in
// their language: who it's from, the work, the total, and how to accept or pay.
// Kept free of server code so it can be unit tested. One short sentence per entry,
// so the voice pauses between them and "Stop" works at once.

type Lang = "es" | "en";
type Item = { kind: string; description: string };

type EstimateFacts = {
  title: string;
  status: "draft" | "sent" | "accepted" | "declined";
  valid_until: string | null;
  discount_cents: number;
  tax_cents: number;
  total_cents: number;
  invoice_token?: string | null;
  business: { name: string; phone: string };
  customer: { name: string; language: Lang };
  items: Item[];
};

type InvoiceFacts = {
  title: string;
  status: "open" | "processing" | "paid" | "void";
  kind: "full" | "deposit" | "balance";
  deposit_cents: number;
  tax_cents: number;
  total_cents: number;
  business: { name: string; phone: string };
  customer: { name: string; language: Lang };
  items: Item[];
};

/** More lines than this is too much to listen to; the rest are only counted. */
const MAX_LINES = 5;

/** First line of a description, without its unit: "Paint walls (per sq ft)" is just "Paint walls". */
const short = (text: string) => text.trim().split("\n")[0].replace(/\s*\((?:por|per)\s[^()]*\)\s*$/i, "").replace(/[.:;,\s]+$/, "").slice(0, 160);

/** The work first (labor lines), then materials, and how many more there are. */
function work(items: Item[], title: string, lang: Lang): string[] {
  const ordered = [...items.filter((i) => i.kind === "labor"), ...items.filter((i) => i.kind !== "labor")];
  const lines = ordered.map((i) => short(i.description)).filter((d) => d && d.toLowerCase() !== title.toLowerCase());
  const said = lines.slice(0, MAX_LINES);
  const more = lines.length - said.length;
  const out: string[] = [];
  if (title) out.push(lang === "es" ? `El trabajo es: ${title}.` : `The work is: ${title}.`);
  if (said.length) out.push(lang === "es" ? "Incluye:" : "It includes:", ...said.map((d) => `${d}.`));
  if (more > 0) {
    out.push(lang === "es"
      ? `Y ${more} ${more === 1 ? "cosa más, que está" : "cosas más, que están"} en la lista de esta página.`
      : `And ${more} more ${more === 1 ? "item" : "items"}, listed on this page.`);
  }
  return out;
}

const callUs = (business: { name: string; phone: string }, lang: Lang) => (business.phone
  ? [lang === "es"
    ? `Si tiene preguntas, toque el número de teléfono al final de la página para llamar a ${business.name}.`
    : `If you have questions, tap the phone number at the bottom of the page to call ${business.name}.`]
  : []);

const hello = (name: string, lang: Lang) => (lang === "es" ? `Hola, ${name}.` : `Hello, ${name}.`);

export function estimateSpeech(e: EstimateFacts): string[] {
  const lang = e.customer.language;
  const es = lang === "es";
  const total = spokenMoney(e.total_cents, lang);
  const out = [
    hello(e.customer.name, lang),
    es ? `Este es un presupuesto de ${e.business.name}.` : `This is an estimate from ${e.business.name}.`,
    ...work(e.items, short(e.title), lang),
    es
      ? `El total es ${total}${e.tax_cents > 0 ? ", con impuesto incluido" : ""}.`
      : `The total is ${total}${e.tax_cents > 0 ? ", tax included" : ""}.`,
  ];
  if (e.discount_cents > 0) {
    const off = spokenMoney(e.discount_cents, lang);
    out.push(es ? `Ya tiene un descuento de ${off}.` : `That already has a discount of ${off}.`);
  }
  if (e.status === "accepted") {
    out.push(es ? "Este presupuesto ya fue aceptado." : "This estimate was already accepted.");
    if (e.invoice_token) out.push(es ? "Para ver la factura y pagar, toque el botón verde." : "To see the invoice and pay, tap the green button.");
  } else if (e.status === "declined") {
    out.push(es ? "Este presupuesto fue rechazado." : "This estimate was declined.");
  } else {
    if (e.valid_until) {
      const day = formatDay(e.valid_until, lang, "long");
      out.push(es ? `Es válido hasta el ${day}.` : `It's good until ${day}.`);
    }
    out.push(...(es ? [
      "Si quiere seguir adelante, baje en la página, escriba su nombre y marque la casilla.",
      "Marcar la casilla quiere decir que acepta firmar de forma electrónica.",
      "Después toque el botón verde, Aceptar y firmar.",
      "Si no lo quiere, toque No, gracias.",
    ] : [
      "If you want to go ahead, scroll down, type your name and check the box.",
      "Checking the box means you agree to sign electronically.",
      "Then tap the green button, Accept and sign.",
      "If you don't want it, tap Decline.",
    ]));
  }
  return [...out, ...callUs(e.business, lang)];
}

/** `pay` says which buttons the page shows right now. */
export function invoiceSpeech(i: InvoiceFacts, pay: { card: boolean; bank: boolean }): string[] {
  const lang = i.customer.language;
  const es = lang === "es";
  const total = spokenMoney(i.total_cents, lang);
  const from = i.business.name;
  const what = es
    ? { full: "una factura", deposit: "una factura de depósito", balance: "la factura final" }[i.kind]
    : { full: "an invoice", deposit: "a deposit invoice", balance: "the final invoice" }[i.kind];
  const out = [
    hello(i.customer.name, lang),
    es ? `Esta es ${what} de ${from}.` : `This is ${what} from ${from}.`,
    ...work(i.items, short(i.title), lang),
  ];
  if (i.status === "void") {
    out.push(es ? "Esta factura fue cancelada. No tiene que pagar nada." : "This invoice was cancelled. You don't have to pay anything.");
  } else if (i.status === "paid") {
    out.push(es ? `Ya está pagada: ${total}. ¡Gracias!` : `It's already paid: ${total}. Thank you!`);
  } else if (i.status === "processing") {
    out.push(es
      ? `Su pago de ${total} desde el banco va en camino. Normalmente tarda de 3 a 5 días hábiles.`
      : `Your bank payment of ${total} is on its way. It usually takes 3 to 5 business days.`);
  } else {
    if (i.kind === "balance" && i.deposit_cents > 0) {
      const paid = spokenMoney(i.deposit_cents, lang);
      out.push(es ? `Ya descontamos su depósito de ${paid}.` : `Your deposit of ${paid} is already taken off.`);
    }
    out.push(es
      ? `Lo que debe pagar es ${total}${i.tax_cents > 0 ? ", con impuesto incluido" : ""}.`
      : `The amount to pay is ${total}${i.tax_cents > 0 ? ", tax included" : ""}.`);
    if (pay.card) out.push(es ? "Para pagar con tarjeta, toque el botón verde." : "To pay by card, tap the green button.");
    if (pay.bank) out.push(es ? "Para pagar desde su cuenta de banco, toque el botón blanco." : "To pay from your bank account, tap the white button.");
    if (!pay.card && !pay.bank) out.push(es ? `Para pagar, comuníquese con ${from}.` : `To pay, please contact ${from}.`);
  }
  return [...out, ...callUs(i.business, lang)];
}

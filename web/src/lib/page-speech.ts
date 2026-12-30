import { formatDay } from "./dates.ts";
import { sections } from "./esign/common.ts";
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

/** `next.note` is the line the page shows about what happens now; `next.payable` = an invoice waits to be paid. */
export function estimateSpeech(e: EstimateFacts, next: { note?: string; payable?: boolean } = {}): string[] {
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
    if (next.note) out.push(...sentencesOf(next.note));
    if (e.invoice_token && next.payable !== false) out.push(es ? "Para ver la factura y pagar, toque el botón verde." : "To see the invoice and pay, tap the green button.");
  } else if (e.status === "declined") {
    out.push(es ? "Este presupuesto fue rechazado." : "This estimate was declined.");
  } else {
    if (e.valid_until) {
      const day = formatDay(e.valid_until, lang, "long");
      out.push(es ? `Es válido hasta el ${day}.` : `It's good until ${day}.`);
    }
    out.push(...(es ? [
      "Si quiere seguir adelante, baje en la página y toque el botón que tiene su nombre.",
      "Marque la casilla.",
      "Marcar la casilla quiere decir que acepta firmar de forma electrónica.",
      "Después toque el botón verde, Aceptar y firmar.",
      "Si no lo quiere, toque No, gracias.",
    ] : [
      "If you want to go ahead, scroll down and tap the button with your name on it.",
      "Check the box.",
      "Checking the box means you agree to sign electronically.",
      "Then tap the green button, Accept and sign.",
      "If you don't want it, tap Decline.",
    ]));
  }
  return [...out, ...callUs(e.business, lang)];
}

/** Longer text (terms, an agreement) cut into sentences, so "Stop" works at once and no browser cuts it short. */
export const sentencesOf = (text: string): string[] =>
  text.replace(/([.!?;:])\s+/g, "$1\n").split("\n").map((s) => s.trim()).filter(Boolean);

type DocFacts = {
  kind: "change_order" | "agreement";
  title: string;
  body: string;
  amount_cents: number | null;
  new_total_cents: number | null;
  /** How many boxes the customer has to initial. */
  initials: number;
  business: { name: string; phone: string };
  customer: string;
  lang: Lang;
};

/** A change order or agreement, read in full (it's what they sign), then how to sign it. */
export function docSpeech(d: DocFacts): string[] {
  const es = d.lang === "es";
  const what = es
    ? { change_order: "una orden de cambio", agreement: "un acuerdo" }[d.kind]
    : { change_order: "a change order", agreement: "an agreement" }[d.kind];
  const out = [
    ...(d.customer ? [hello(d.customer, d.lang)] : []),
    es ? `${d.business.name} le envió ${what} para firmar.` : `${d.business.name} sent you ${what} to sign.`,
    `${short(d.title)}.`,
    ...sections(d.body).flatMap(sentencesOf),
  ];
  if (d.kind === "change_order" && d.amount_cents !== null) {
    const amount = spokenMoney(d.amount_cents, d.lang);
    if (d.amount_cents > 0) out.push(es ? `El precio sube ${amount}.` : `The price goes up by ${amount}.`);
    else if (d.amount_cents < 0) out.push(es ? `El precio baja ${amount}.` : `The price goes down by ${amount}.`);
    else out.push(es ? "El precio no cambia." : "The price doesn't change.");
    if (d.new_total_cents !== null) {
      const total = spokenMoney(d.new_total_cents, d.lang);
      out.push(es ? `El nuevo total del trabajo es ${total}.` : `The new job total is ${total}.`);
    }
  }
  if (d.initials > 0) {
    out.push(es
      ? `Para firmar, primero toque ${d.initials === 1 ? "la caja amarilla" : `las ${d.initials} cajas amarillas`} para poner sus iniciales.`
      : `To sign, first tap the ${d.initials === 1 ? "yellow box" : `${d.initials} yellow boxes`} to put your initials.`);
  }
  out.push(...(es ? [
    "Después toque el botón que tiene su nombre.",
    "Marque la casilla. Eso quiere decir que acepta firmar de forma electrónica.",
    "Al final toque el botón verde, Firmar.",
    "Si no está de acuerdo, no firme. Toque No estoy de acuerdo.",
  ] : [
    "Then tap the button with your name on it.",
    "Check the box. That means you agree to sign electronically.",
    "Last, tap the green button, Sign.",
    "If you don't agree, don't sign. Tap I don't agree.",
  ]));
  if (d.business.phone) {
    out.push(es
      ? `Si tiene preguntas, toque el número de teléfono al principio de la página para llamar a ${d.business.name}.`
      : `If you have questions, tap the phone number at the top of the page to call ${d.business.name}.`);
  }
  return out;
}

/** `pay` says which buttons the page shows right now. */
export function invoiceSpeech(i: InvoiceFacts, pay: { card: boolean; bank: boolean }, note = ""): string[] {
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
  return [...out, ...sentencesOf(note), ...callUs(i.business, lang)];
}

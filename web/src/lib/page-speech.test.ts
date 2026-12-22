import { test } from "node:test";
import assert from "node:assert/strict";
import { docSpeech, estimateSpeech, invoiceSpeech, sentencesOf } from "./page-speech.ts";
import { speakable, spokenMoney } from "./speakable.ts";

const business = { name: "Pinturas Luis", phone: "9145550101" };
const labor = (description: string) => ({ kind: "labor", description });
const material = (description: string) => ({ kind: "material", description });

const estimate = (more = {}) => ({
  title: "Interior painting", status: "sent" as const, valid_until: "2027-01-15", discount_cents: 0, tax_cents: 0, total_cents: 125050,
  business, customer: { name: "Jane", language: "en" as "en" | "es" }, items: [material("Paint (per gallon)"), labor("Paint two bedrooms")], ...more,
});
const invoice = (more = {}) => ({
  title: "Interior painting", status: "open" as const, kind: "full" as "full" | "deposit" | "balance", deposit_cents: 0, tax_cents: 0, total_cents: 60000,
  business, customer: { name: "Jane", language: "en" as "en" | "es" }, items: [labor("Paint two bedrooms")], ...more,
});

test("money is said as dollars in both languages", () => {
  assert.equal(spokenMoney(125050, "en"), "1250 dollars and 50 cents");
  assert.equal(spokenMoney(125050, "es"), "1250 dólares con 50 centavos");
  assert.equal(spokenMoney(100, "es"), "1 dólar");
  assert.equal(spokenMoney(101, "en"), "1 dollar and 1 cent");
});

test("prices inside a sentence are written out; nothing else changes", () => {
  assert.equal(speakable("Son $1,200.50. ¿Está bien?", "es"), "Son 1200 dólares con 50 centavos. ¿Está bien?");
  assert.equal(speakable("$150, or $90 for 2 rooms", "en"), "150 dollars, or 90 dollars for 2 rooms");
  assert.equal(speakable("The room is 12.5 by 14 feet", "en"), "The room is 12.5 by 14 feet");
  assert.equal(speakable("• Sala 🏠 gris", "es"), "Sala gris");
});

test("an open estimate says who, the work (labor first), the total and how to accept", () => {
  const said = estimateSpeech(estimate()).join(" ");
  assert.match(said, /^Hello, Jane\. This is an estimate from Pinturas Luis\. The work is: Interior painting\. It includes: Paint two bedrooms\. Paint\. The total is 1250 dollars and 50 cents\./);
  assert.match(said, /good until January 15, 2027/);
  assert.match(said, /tap the green button, Accept and sign/);
});

test("Spanish customers hear it in Spanish, with tax and discount", () => {
  const said = estimateSpeech(estimate({ customer: { name: "Rosa", language: "es" }, tax_cents: 500, discount_cents: 2000 })).join(" ");
  assert.match(said, /Este es un presupuesto de Pinturas Luis/);
  assert.match(said, /1250 dólares con 50 centavos, con impuesto incluido/);
  assert.match(said, /descuento de 20 dólares/);
  assert.match(said, /Aceptar y firmar/);
  assert.doesNotMatch(said, /The |tap /);
});

test("a long list is cut and the rest counted", () => {
  const items = Array.from({ length: 8 }, (_, n) => labor(`Room ${n + 1}`));
  const said = estimateSpeech(estimate({ items })).join(" ");
  assert.match(said, /Room 5\. And 3 more items, listed on this page/);
  assert.doesNotMatch(said, /Room 6/);
});

test("an answered estimate doesn't ask to sign again", () => {
  assert.doesNotMatch(estimateSpeech(estimate({ status: "accepted" })).join(" "), /check the box/i);
  assert.doesNotMatch(estimateSpeech(estimate({ status: "declined" })).join(" "), /check the box/i);
});

test("an invoice only mentions the ways to pay that are on the page", () => {
  const all = invoiceSpeech(invoice(), { card: true, bank: true }).join(" ");
  assert.match(all, /amount to pay is 600 dollars/);
  assert.match(all, /green button/);
  assert.match(all, /bank account/);
  const none = invoiceSpeech(invoice(), { card: false, bank: false }).join(" ");
  assert.doesNotMatch(none, /button/);
  assert.match(none, /please contact Pinturas Luis/);
});

test("a final invoice says the deposit is off; paid and cancelled ones ask for nothing", () => {
  assert.match(invoiceSpeech(invoice({ kind: "balance", deposit_cents: 30000 }), { card: true, bank: false }).join(" "), /deposit of 300 dollars is already taken off/);
  for (const status of ["paid", "void", "processing"]) {
    assert.doesNotMatch(invoiceSpeech(invoice({ status }), { card: true, bank: true }).join(" "), /To pay|amount to pay/);
  }
});

const doc = (more = {}) => ({
  kind: "change_order" as "change_order" | "agreement", title: "Extra closet", body: "Paint the closet too.\n\nSame color.", amount_cents: 20000 as number | null,
  new_total_cents: 145050 as number | null, initials: 1, business, customer: "Jane", lang: "en" as "en" | "es", ...more,
});

test("long text is cut into sentences without breaking prices", () => {
  assert.deepEqual(sentencesOf("Pay $1,200.50 now. Then: the rest\nLater."), ["Pay $1,200.50 now.", "Then:", "the rest", "Later."]);
});

test("a change order is read in full, with which way the price goes", () => {
  const up = docSpeech(doc()).join(" ");
  assert.match(up, /sent you a change order to sign\. Extra closet\. Paint the closet too\. Same color\. The price goes up by 200 dollars\. The new job total is 1450 dollars and 50 cents\./);
  assert.match(up, /tap the yellow box to put your initials/);
  assert.match(docSpeech(doc({ amount_cents: -5000 })).join(" "), /goes down by 50 dollars/);
  assert.match(docSpeech(doc({ amount_cents: 0 })).join(" "), /price doesn't change/);
});

test("an agreement in Spanish reads every part and says how to say no", () => {
  const body = Array.from({ length: 9 }, (_, n) => `Parte ${n + 1}.`).join("\n\n");
  const said = docSpeech(doc({ kind: "agreement", body, lang: "es", initials: 9, amount_cents: null, new_total_cents: null })).join(" ");
  assert.match(said, /un acuerdo para firmar/);
  assert.match(said, /Parte 9\./);
  assert.match(said, /las 9 cajas amarillas/);
  assert.match(said, /No estoy de acuerdo/);
  assert.doesNotMatch(said, /precio|The /);
});

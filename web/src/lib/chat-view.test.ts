import assert from "node:assert/strict";
import { test } from "node:test";
import { incomingView, needsAppLanguage, previewLine, sentView } from "./chat-view.ts";

const fromSarah = { body: "Perfect. Could you start after the 5th?", body_lang: "en", translation: "Perfecto. ¿Podrían empezar después del 5?", translation_lang: "es" };

test("app in English: an English customer's own words come first and are read in English", () => {
  assert.deepEqual(incomingView(fromSarah, "en"), { main: fromSarah.body, other: fromSarah.translation, lang: "en", translated: false });
});

test("app in Spanish: the translation comes first and is read in Spanish", () => {
  assert.deepEqual(incomingView(fromSarah, "es"), { main: fromSarah.translation, other: fromSarah.body, lang: "es", translated: true });
});

test("a Spanish customer with an owner who signed up in English works both ways", () => {
  const m = { body: "¿Pueden venir el lunes?", body_lang: "es", translation: "Can you come Monday?", translation_lang: "en" };
  assert.deepEqual(incomingView(m, "en"), { main: m.translation, other: m.body, lang: "en", translated: true });
  assert.deepEqual(incomingView(m, "es"), { main: m.body, other: m.translation, lang: "es", translated: false });
});

test("no version in the app's language: says which language it really is", () => {
  const spanishOnly = { body: "¿Pueden venir el lunes?", body_lang: "es", translation: "", translation_lang: "es" };
  assert.deepEqual(incomingView(spanishOnly, "en"), { main: spanishOnly.body, other: "", lang: "es", translated: false });
  const portuguese = { body: "Podem vir segunda?", body_lang: "pt", translation: "¿Pueden venir el lunes?", translation_lang: "es" };
  assert.equal(incomingView(portuguese, "en").lang, "es");
  assert.equal(incomingView(portuguese, "en").main, portuguese.translation);
});

const toSarah = { kind: "text", direction: "out", body: "Le mando el precio mañana.", body_lang: "es", translation: "I'll send you the price tomorrow.", translation_lang: "en" };

test("what the owner sent shows in the app's language, with the other version underneath", () => {
  assert.deepEqual(sentView(toSarah, "es"), { main: toSarah.body, other: toSarah.translation, translated: false });
  assert.deepEqual(sentView(toSarah, "en"), { main: toSarah.translation, other: toSarah.body, translated: true });
  // Sent to a Spanish-speaking customer: there is no English version.
  const same = { ...toSarah, translation: "", translation_lang: "es" };
  assert.deepEqual(sentView(same, "en"), { main: same.body, other: "", translated: false });
});

test("a sent estimate or invoice says so in the app's language; the customer's text stays as sent", () => {
  const doc = { kind: "estimate", body: "Hi Sarah, here is your estimate: https://x/e/1#2", body_lang: "en", translation: "📝 Le mandaste el presupuesto #12", translation_lang: "es" };
  assert.deepEqual(sentView(doc, "en"), { main: "📝 You sent estimate #12", other: doc.body, translated: false });
  assert.equal(sentView(doc, "es").main, "📝 Le mandaste el estimado #12");
  assert.equal(sentView({ ...doc, kind: "invoice", translation: "🧾 You sent invoice #3" }, "es").main, "🧾 Le mandaste la factura #3");
});

test("the list shows the last message in the app's language", () => {
  assert.equal(previewLine(toSarah, "en"), toSarah.translation);
  assert.equal(previewLine({ ...fromSarah, kind: "text", direction: "in" }, "en"), fromSarah.body);
  assert.equal(previewLine({ ...fromSarah, kind: "text", direction: "in" }, "es"), fromSarah.translation);
});

test("a Spanish-writing customer needs an English version only while the app is in English", () => {
  const jose = { kind: "text", direction: "in", body: "¿Pueden venir el lunes?", body_lang: "es", translation: "", translation_lang: "es" };
  assert.equal(needsAppLanguage(jose, "en"), true);
  assert.equal(needsAppLanguage(jose, "es"), false);
  assert.equal(needsAppLanguage({ ...jose, body_lang: "" }, "en"), false); // its first translation is still on the way
  assert.equal(needsAppLanguage({ ...jose, direction: "out" }, "en"), false);
  // Once filled in, it works both ways and is never translated again.
  const filled = { ...jose, translation: "Can you come Monday?", translation_lang: "en" };
  assert.equal(needsAppLanguage(filled, "en"), false);
  assert.equal(incomingView(filled, "en").main, "Can you come Monday?");
  assert.equal(incomingView(filled, "en").lang, "en");
  assert.equal(incomingView(filled, "es").main, jose.body);
});

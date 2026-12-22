import assert from "node:assert/strict";
import { test } from "node:test";
import { incomingView } from "./chat-view.ts";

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

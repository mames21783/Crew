// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { dict } from "./dictionary.ts";
import { HELP_SCREENS, HELP_TOPICS } from "../config/help-content.ts";
import { brand } from "../config/brand.ts";
import { answerAllowed, goodLineUrl, helpText, hideContacts, labelNames, lineText, lupePrompt, mustBeAPerson, settle, talkText } from "./help-rules.ts";
import { sentences } from "./sentences.ts";

const en = helpText(dict.en);

test("every button named in the help content exists in both languages", () => {
  for (const name of HELP_TOPICS.flatMap((t) => t.facts.flatMap(labelNames))) {
    for (const lang of ["es", "en"] as const) assert.equal(typeof (dict[lang] as Record<string, unknown>)[name], "string", `${lang}.${name}`);
  }
  assert.ok(!/\{\w+\}/.test(en) && !/\{\w+\}/.test(helpText(dict.es)));
});

test("every screen an answer can open exists", () => {
  for (const href of Object.values(HELP_SCREENS)) {
    assert.ok(existsSync(`src/app/(owner)${href}/page.tsx`) || existsSync(`src/app${href}/page.tsx`), href);
  }
});

test("some requests always go to a person, in both languages", () => {
  assert.equal(mustBeAPerson("I want a refund for this month"), "billing");
  assert.equal(mustBeAPerson("Quiero un reembolso"), "billing");
  assert.equal(mustBeAPerson("me cobraron dos veces"), "billing");
  assert.equal(mustBeAPerson("Quiero borrar mi cuenta"), "account");
  assert.equal(mustBeAPerson("please delete my account"), "account");
  assert.equal(mustBeAPerson("Voy a hablar con mi abogado"), "legal");
  assert.equal(mustBeAPerson("Can I talk to a person?"), "asked_for_person");
  assert.equal(mustBeAPerson("quiero hablar con alguien"), "asked_for_person");
});

test("everyday questions still get an instant answer", () => {
  for (const q of ["How do I delete a customer?", "¿Cómo borro un estimado?", "How do I call my customer with the translator?", "¿Cómo cobro el depósito?", "What is the tax issue here?"]) {
    assert.equal(mustBeAPerson(q), null, q);
  }
});

test("an answer can't make up prices, percents or links", () => {
  assert.ok(answerAllowed("Stripe takes 2.9% and Cuadrix 0.5%.", en, ""));
  assert.ok(!answerAllowed("I can give you 20% off.", en, ""));
  assert.ok(!answerAllowed("The plan is $15 a month.", en, ""));
  assert.ok(answerAllowed("Type $450 in the price box.", en, "how do I charge $450"));
  assert.ok(!answerAllowed("Go to https://example.com", en, ""));
  assert.ok(!answerAllowed("  ", en, ""));
});

test("anything doubtful goes to a person", () => {
  assert.deepEqual(settle(null, en, "x"), { outcome: "person", reason: "not_sure" });
  assert.deepEqual(settle({ outcome: "person", reason: "bug", answer: "", screen: "none" }, en, "x"), { outcome: "person", reason: "bug" });
  assert.deepEqual(settle({ outcome: "answer", reason: "none", answer: "We'll refund you $99.", screen: "plan" }, en, "x"), { outcome: "person", reason: "not_sure" });
  assert.deepEqual(settle({ outcome: "answer", reason: "none", answer: "Tap **Settings**.", screen: "prices" }, en, "x"), { outcome: "answer", answer: "Tap Settings.", href: "/settings/prices" });
});

test("Lupe asks back only while there are questions left", () => {
  const ask = { outcome: "ask" as const, reason: "bug" as const, answer: "¿Qué botón tocaste?", language: "es" as const, screen: "none" as const };
  assert.deepEqual(settle(ask, en, "no sirve", 1), { outcome: "ask", answer: "¿Qué botón tocaste?", lang: "es" });
  assert.deepEqual(settle(ask, en, "no sirve", 0), { outcome: "person", reason: "bug" });
});

test("sentences are split for reading out loud", () => {
  assert.deepEqual(sentences("Toca Clientes. ¿Ya está? Toca Guardar.\n2. Listo."), ["Toca Clientes.", "¿Ya está?", "Toca Guardar.", "2. Listo."]);
});

test("the line to Claude only goes to Anthropic and hides contacts", () => {
  assert.ok(goodLineUrl("https://api.anthropic.com/v1/claude_code/routines/trig_01Abc/fire"));
  assert.ok(!goodLineUrl("https://api.anthropic.com.evil.com/v1/claude_code/routines/trig_01Abc/fire"));
  assert.ok(!goodLineUrl("http://127.0.0.1:4010/fire"));
  assert.ok(goodLineUrl("http://127.0.0.1:4010/fire", true));
  assert.equal(hideContacts("Call Ana (914) 555-0123 or ana@test.com"), "Call Ana [phone] or [email]");
  assert.equal(hideContacts("9145550123, estimate 1042 for $12,500"), "[phone], estimate 1042 for $12,500");
  const text = lineText({ id: "abc", words: "Se cerró. Mi cel 914-555-0123", summary: "", talk: "", kind: "problem", reason: "bug", page: "/customers/1?q=Ana", device: "iPhone", lang: "es", errors: "", hasPicture: true, wantsCall: false, link: "https://cuadrix.app/founder/problems" });
  assert.ok(!text.includes("0123") && !text.includes("q=Ana") && text.includes("Se cerró"));
});

test("Lupe never poses as a person, and the talk is kept for whoever takes over", () => {
  for (const lang of ["es", "en"] as const) assert.match(lupePrompt(lang, helpText(dict[lang])), /not a person/);
  assert.equal(talkText([{ question: "¿Cómo cobro?", answer: "Toca Cobros.", reason: "" }, { question: "No sirve", answer: "", reason: "upset" }]),
    "They asked: ¿Cómo cobro?\nLupe: Toca Cobros.\n\nThey asked: No sirve\nLupe: (passed to a person: upset)");
});

test("Lupe gives out the message number only while it is switched on", () => {
  for (const text of [helpText(dict.en), helpText(dict.es)]) assert.equal(text.includes(brand.messagePhone), brand.messagePhoneOn);
});

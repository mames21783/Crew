import { test } from "node:test";
import assert from "node:assert/strict";
import { dict } from "./dictionary.ts";
import { GUIDE } from "../config/guide.ts";
import { lessonText } from "./lessons.ts";
import { guided, guidePhase, guideStep, type GuideScreen } from "./guide.ts";

const blank: GuideScreen = { canTalk: true, talkShown: true, listening: false, busy: false, name: false, customer: true, job: false, question: false, lines: false, noPrice: false };

test("points at one thing at a time, in the order the owner does it", () => {
  assert.equal(guidePhase("customer", blank), "customerTalk");
  assert.equal(guidePhase("customer", { ...blank, listening: true }), "listening");
  assert.equal(guidePhase("customer", { ...blank, name: true }), "customerSave");
  assert.equal(guidePhase("customer", { ...blank, canTalk: false }), "customerType");
  assert.equal(guidePhase("estimate", { ...blank, customer: false }), "pickCustomer");
  assert.equal(guidePhase("estimate", blank), "jobTalk");
  assert.equal(guidePhase("estimate", { ...blank, job: true }), "build");
  assert.equal(guidePhase("estimate", { ...blank, job: true, busy: true }), "wait");
  assert.equal(guidePhase("estimate", { ...blank, job: true, lines: true, question: true }), "question");
  assert.equal(guidePhase("estimate", { ...blank, job: true, lines: true, noPrice: true }), "price");
  assert.equal(guidePhase("estimate", { ...blank, job: true, lines: true }), "estimateSave");
  assert.equal(guidePhase("send", blank), "send");
});

test("never says to type just because the Talk button hasn't loaded", () => {
  for (const kind of ["customer", "estimate"] as const) assert.equal(guidePhase(kind, { ...blank, talkShown: false }), null);
  assert.equal(guidePhase("customer", { ...blank, canTalk: false, talkShown: false }), "customerType");
  assert.equal(guidePhase("estimate", { ...blank, canTalk: false, talkShown: false }), "jobType");
});

test("listening and waiting keep the step's number", () => {
  assert.equal(guideStep("listening", 3), 3);
  assert.equal(guideStep("build", 3), 4);
});

test("every pointer names real buttons in both languages", () => {
  for (const p of Object.values(GUIDE)) for (const lang of ["es", "en"] as const) assert.ok(!/[{}]/.test(lessonText(p[lang], dict[lang])));
});

test("the address keeps what it already had", () => {
  assert.equal(guided("/customers/new"), "/customers/new?guia=1");
  assert.equal(guided("/estimates/new?customer=1"), "/estimates/new?customer=1&guia=1");
});

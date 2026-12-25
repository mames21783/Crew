import assert from "node:assert/strict";
import { test } from "node:test";
import { isRecordingSid, messageReply, needsCall, ownerNews, recordMessage, smsReply, unknownMenu } from "./phone-message-rules.ts";

test("the voice says it is automatic and what happens to the recording, then records", () => {
  const en = recordMessage("en", "https://x.test/m?a=1&b=2");
  assert.match(en, /automatic helper/);
  assert.match(en, /delete the recording/);
  assert.match(en, /<Record action="https:\/\/x\.test\/m\?a=1&amp;b=2"/);
  assert.ok(en.indexOf("<Record") < en.indexOf("hear anything"));
  assert.match(recordMessage("es", "x"), /el ayudante automático/);
  // Lupe is male, in both languages, from the first word to the last.
  const voices = (xml: string) => [...new Set([...xml.matchAll(/voice="([^"]+)"/g)].map((m) => m[1]))].join();
  assert.equal(voices(en), "Polly.Matthew-Neural");
  assert.equal(voices(recordMessage("es", "x", true)), "Polly.Pedro-Neural");
  assert.ok(!en.includes("number is hidden") && recordMessage("en", "x", true).includes("number is hidden"));
});

test("a key changes the greeting to the other language", () => {
  const en = recordMessage("en", "https://x.test/m", false, "https://x.test/l?lang=en");
  assert.ok(en.indexOf("Para español, marca 2.") > en.indexOf("<Gather") && en.indexOf("Para español") < en.indexOf("automatic helper"));
  assert.ok(en.indexOf("</Gather>") < en.indexOf("<Record"), "the tone comes after the choice");
  assert.match(recordMessage("es", "x", false, "y"), /Matthew-Neural">For English, press 1\./);
  assert.ok(!recordMessage("es", "x").includes("<Gather"));
});

test("an unknown number has to press a key before it can leave a message", () => {
  const menu = unknownMenu("https://x.test/k");
  assert.ok(menu.includes("<Gather") && !menu.includes("<Record") && menu.includes("<Hangup/>"));
});

test("each kind of message gets the right answer", () => {
  assert.equal(messageReply({ outcome: "answer", answer: "Tap Settings.", href: null }, "en"), "Tap Settings.");
  assert.match(messageReply({ outcome: "person", reason: "bug" }, "en"), /looking into/);
  assert.match(messageReply({ outcome: "person", reason: "billing" }, "en"), /will call you back/);
  assert.match(messageReply({ outcome: "person", reason: "upset" }, "es"), /te va a llamar/);
  assert.match(messageReply({ outcome: "ask", answer: "¿Qué tocaste?" }, "es"), /¿Qué tocaste\?/);
  assert.ok(needsCall({ outcome: "person", reason: "upset" }));
  assert.ok(!needsCall({ outcome: "person", reason: "bug" }));
  assert.ok(!needsCall({ outcome: "answer", answer: "x", href: null }));
});

test("a long answer by text keeps the whole link", () => {
  const link = "https://cuadrix.app/help";
  const sms = smsReply("a".repeat(1200), link, "en");
  assert.ok(sms.length <= 600 && sms.endsWith(link) && sms.includes("…"));
  assert.ok(!smsReply("Short.", link, "es").includes("…"));
});

test("the owner is told about a new answer or a fix, once", () => {
  const v = { status: "fixed", oldStatus: "new", reply: "", oldReply: "", kind: "problem" };
  assert.equal(ownerNews(v), "fixed");
  assert.equal(ownerNews({ ...v, oldStatus: "fixed" }), null);
  assert.equal(ownerNews({ ...v, kind: "question" }), null);
  assert.equal(ownerNews({ ...v, status: "fixing" }), null);
  assert.equal(ownerNews({ ...v, reply: "Done!" }), "reply");
  assert.equal(ownerNews({ ...v, oldStatus: "fixed", reply: "Done!", oldReply: "Done!" }), null);
});

test("only Twilio's own recording ids", () => {
  assert.ok(isRecordingSid("RE0123456789abcdef"));
  assert.ok(!isRecordingSid("../x"));
  assert.ok(!isRecordingSid(undefined));
});

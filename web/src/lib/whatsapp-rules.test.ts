// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  findTemplate, fromWaAddress, helpStepsKey, MEDIA_LABEL, mediaExtension, mediaKind, nextStatus, pickConversation, renderTemplate, sendProblem, TEMPLATES, templateValue,
  twilioSignature, validTwilioSignature, waPhone, windowOpen, withBusinessName,
} from "./whatsapp-rules.ts";

test("phones become WhatsApp numbers", () => {
  assert.equal(waPhone("(914) 555-0142"), "+19145550142");
  assert.equal(waPhone(""), null);
  assert.equal(fromWaAddress("whatsapp:+19145550142"), "+19145550142");
  assert.equal(fromWaAddress("whatsapp:+593991234567"), "+593991234567");
});

test("the 24-hour window", () => {
  const now = new Date("2027-01-10T15:00:00Z");
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600 * 1000).toISOString();
  assert.equal(windowOpen(null, now), false);
  assert.equal(windowOpen(hoursAgo(1), now), true);
  assert.equal(windowOpen(hoursAgo(23.8), now), true);
  assert.equal(windowOpen(hoursAgo(23.95), now), false); // too close to the edge
  assert.equal(windowOpen(hoursAgo(30), now), false);
});

test("a reply goes to the business that wrote last", () => {
  const picked = pickConversation([
    { id: "a", business_id: "luis", last_outbound_at: "2027-01-01T10:00:00Z", last_message_at: null },
    { id: "b", business_id: "ana", last_outbound_at: "2027-01-05T10:00:00Z", last_message_at: null },
    { id: "c", business_id: "old", last_outbound_at: null, last_message_at: "2027-01-03T10:00:00Z" },
  ]);
  assert.equal(picked?.id, "b");
  assert.equal(pickConversation([]), null);
});

test("template values follow Meta's rules", () => {
  assert.equal(templateValue("Line one\n\nline   two\tend"), "Line one line two end");
  assert.equal(templateValue("   "), "-");
  assert.equal(templateValue("x".repeat(2000)).length, 900);
});

test("every template is valid for Meta", () => {
  const names = new Set<string>();
  for (const t of TEMPLATES) {
    assert.match(t.name, /^[a-z0-9_]+$/);
    assert.ok(!names.has(t.name), `duplicate ${t.name}`);
    names.add(t.name);
    const vars = [...t.body.matchAll(/\{\{(\d+)\}\}/g)].map((m) => m[1]);
    assert.deepEqual(vars, vars.map((_, i) => String(i + 1)), `${t.name}: variables in order`);
    assert.ok(!/^\s*\{\{/.test(t.body) && !/\}\}\s*$/.test(t.body), `${t.name}: can't start or end with a variable`);
    assert.ok(!/\}\}\s*\{\{/.test(t.body), `${t.name}: no variables side by side`);
    for (const v of vars) assert.ok(t.sample[v], `${t.name}: sample for {{${v}}}`);
    assert.ok(t.body.length < 1024);
  }
  for (const key of ["estimate", "invoice", "message", "owner_alert", "agreement_signed"] as const) {
    for (const lang of ["en", "es"] as const) assert.equal(findTemplate(key, lang).lang, lang);
  }
});

test("an answer in steps has a line for each one", () => {
  assert.equal(helpStepsKey(1), null);
  assert.equal(helpStepsKey(6), null);
  const def = findTemplate(helpStepsKey(2)!, "en");
  assert.match(renderTemplate(def, def.sample), /Cuadrix:\n\nStep 1: Tap the gear for Settings\.\n\nStep 2: Tap Prices\.\n\nSee them here.*https:\/\/cuadrix\.app\/help\n/);
  assert.match(renderTemplate(findTemplate("help_steps_5", "es"), findTemplate("help_steps_5", "es").sample), /Paso 5: Toca Guardar\./);
});

test("a template reads naturally once filled", () => {
  const text = renderTemplate(findTemplate("estimate", "en"), { "1": "Sarah", "2": "Luis Family Construction", "3": "https://cuadrix.app/e/abc" });
  assert.match(text, /^Hi Sarah, this is Luis Family Construction, sending you your estimate through Cuadrix\./);
  assert.match(text, /https:\/\/cuadrix\.app\/e\/abc/);
});

test("free messages carry the business name", () => {
  assert.equal(withBusinessName(" Luis Family Construction ", "See you Monday"), "*Luis Family Construction*\nSee you Monday");
});

test("delivery status only moves forward", () => {
  assert.equal(nextStatus("queued", "sent"), "sent");
  assert.equal(nextStatus("sent", "delivered"), "delivered");
  assert.equal(nextStatus("read", "delivered"), "read");
  assert.equal(nextStatus("sent", "undelivered"), "failed");
  assert.equal(nextStatus("read", "failed"), "read");
  assert.equal(nextStatus("demo", "sent"), "demo");
  assert.equal(nextStatus("sent", "something-new"), "sent");
});

test("Twilio errors become something the owner can act on", () => {
  assert.equal(sendProblem(63016), "window");
  assert.equal(sendProblem(21211), "number");
  assert.equal(sendProblem(null), "other");
});

test("Twilio signatures", () => {
  // Checked against the official twilio npm package (getExpectedTwilioSignature).
  const params = { CallSid: "CA1234567890ABCDE", Caller: "+12349013030", Digits: "1234", From: "+12349013030", To: "+18005551212" };
  const url = "https://example.com/myapp.php?foo=1&bar=2";
  assert.equal(twilioSignature("12345", url, params), "vNe7KK2kJwCsxc9K3OLkkKB3qqI=");
  assert.equal(validTwilioSignature("12345", "vNe7KK2kJwCsxc9K3OLkkKB3qqI=", ["https://other", url], params), true);
  assert.equal(validTwilioSignature("12345", "vNe7KK2kJwCsxc9K3OLkkKB3qqI=", [url], { ...params, Digits: "9" }), false);
  assert.equal(validTwilioSignature("12345", null, [url], params), false);
  assert.equal(validTwilioSignature("", "x", [url], params), false);
});

test("a voice note is never called a photo", () => {
  assert.equal(mediaKind("audio/ogg"), "voice");
  assert.equal(mediaKind("audio/ogg; codecs=opus"), "voice");
  assert.equal(mediaKind("image/jpeg"), "photo");
  assert.equal(mediaKind("video/mp4"), "video");
  assert.equal(mediaKind("application/pdf"), "file");
  assert.equal(mediaKind(""), "file");
  assert.match(MEDIA_LABEL.es.voice, /voz/);
  assert.equal(mediaExtension("audio/ogg; codecs=opus"), "ogg");
  assert.equal(mediaExtension("application/x-unknown"), "bin");
});

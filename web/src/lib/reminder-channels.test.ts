// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { emailBody, emailSubject, goodEmail, plannedChannels, smsBody, textInstead, ownerEmailBody } from "./reminder-channels.ts";
import { planFollowupReminders } from "./auto-reminders.ts";
import type { Followup } from "./followups.ts";

const all = {};
const both = { phone: "(914) 555-0101", email: "sarah@example.com" };

test("WhatsApp first, email too; all on when the owner never chose", () => {
  assert.deepEqual(plannedChannels(all, both), ["whatsapp", "email"]);
  assert.deepEqual(plannedChannels({ by_whatsapp: false }, both), ["sms", "email"]);
  assert.deepEqual(plannedChannels({ by_whatsapp: false, by_sms: false }, both), ["email"]);
  assert.deepEqual(plannedChannels({ by_email: false }, both), ["whatsapp"]);
  assert.deepEqual(plannedChannels(all, { phone: "", email: "sarah@example.com" }), ["email"]);
  assert.deepEqual(plannedChannels(all, { phone: "", email: "not an email" }), []);
  assert.deepEqual(plannedChannels({ by_whatsapp: false, by_sms: false, by_email: false }, both), []);
  assert.deepEqual(plannedChannels(all, null), []);
});

test("a text instead only when WhatsApp can't reach the person and texts are on", () => {
  assert.equal(textInstead(all, "number"), true);
  assert.equal(textInstead(all, "template"), true);
  assert.equal(textInstead(all, "other"), false);
  assert.equal(textInstead({ by_sms: false }, "number"), false);
});

test("email addresses", () => {
  assert.equal(goodEmail(" jane@example.com "), "jane@example.com");
  assert.equal(goodEmail("jane@example"), null);
  assert.equal(goodEmail("a b@example.com"), null);
  assert.equal(goodEmail(""), null);
});

test("text and email say who it's from, in the customer's language", () => {
  assert.equal(smsBody("Rivera Painting", "Hi Sarah", "en"), "Rivera Painting via Cuadrix: Hi Sarah Reply STOP to opt out.");
  assert.equal(smsBody("Rivera Painting", "See you at 9", "en", false), "Rivera Painting via Cuadrix: See you at 9");
  assert.match(smsBody("Rivera", "Hola", "es"), /Responda STOP/);
  assert.equal(emailSubject("invoice", "Rivera Painting", "en", 12), "Reminder: invoice #12 from Rivera Painting");
  assert.equal(emailSubject("estimate", "Rivera", "es", 3), "Su presupuesto #3 de Rivera");
  const link = "https://cuadrix.app/i/tok";
  const e = emailBody({ business: "R & <Co>", text: `Hi Sarah, pay here: ${link} Thank you!`, link, lang: "en", canReply: true });
  assert.match(e.html, /R &amp; &lt;Co&gt;/);
  assert.match(e.html, /href="https:\/\/cuadrix\.app\/i\/tok"[^>]*>View and pay</);
  assert.match(e.text, /You can reply to this email/);
});

test("customers with only an email still get reminders", () => {
  const f: Followup = {
    kind: "invoice", id: "i1", number: 7, title: "x", total_cents: 1, public_token: "tok", daysWaiting: 6, viewed: false, expiresInDays: null, score: 1,
    customer: { id: "c1", name: "Sarah", phone: "", email: "sarah@example.com", language: "en" },
  };
  const on = { estimates: true, invoices: true, appointments: true };
  const [r] = planFollowupReminders([f], {}, on, "en", "https://cuadrix.app");
  assert.deepEqual(r.via, ["email"]);
  assert.equal(r.link, "https://cuadrix.app/i/tok");
  assert.equal(planFollowupReminders([f], {}, { ...on, by_email: false }, "en", "x").length, 0);
});

test("asking for another day is an outlined button that says so", () => {
  const link = "https://x/j/abc";
  const mail = (lang: "en" | "es") => emailBody({ business: "R", text: `Tomorrow at 8. Ask here: ${link}`, link, lang, canReply: true });
  assert.match(mail("en").html, /border:2px solid[^>]*>Need to Reschedule</);
  assert.match(mail("es").html, />Necesito cambiar el día</);
  assert.ok(mail("en").text.includes(link));
});

test("the owner's email says to open the app from its icon, before one small link and no button", () => {
  for (const lang of ["en", "es"] as const) {
    const e = ownerEmailBody({ business: "R & Co", text: "Ana <b> signed.", link: "https://x/estimates/1?link=1", lang });
    assert.ok(e.html.indexOf("📱") > 0 && e.html.indexOf("📱") < e.html.indexOf("href="));
    assert.equal(e.html.match(/https:/g)?.length, 1); // the address itself isn't shown: Gmail would make it a second link
    assert.doesNotMatch(e.html, /inline-block|<b>/);
    assert.ok(e.text.includes("https://x/estimates/1?link=1"));
  }
});

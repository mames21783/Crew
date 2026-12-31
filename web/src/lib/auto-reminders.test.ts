// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanReviewLink, insideTemplate, planAppointmentReminders, planFollowupReminders, planReviewRequests, reminderText } from "./auto-reminders.ts";
import type { Followup } from "./followups.ts";

const on = { estimates: true, invoices: true, appointments: true };
const f = (kind: "estimate" | "invoice", id: string, phone = "(914) 555-0101"): Followup => ({
  kind, id, number: 7, title: "x", total_cents: 1, public_token: "tok", daysWaiting: 4, viewed: false, expiresInDays: null, score: 1,
  customer: { id: "c1", name: "Sarah Mitchell", phone, email: "", language: "en" },
});

test("only switched-on kinds, only with a phone, and never past the limit", () => {
  const due = [f("estimate", "e1"), f("invoice", "i1"), f("estimate", "e2", "")];
  assert.deepEqual(planFollowupReminders(due, {}, on, "es", "https://cuadrix.app").map((r) => r.refId), ["e1", "i1"]);
  assert.deepEqual(planFollowupReminders(due, {}, { ...on, invoices: false }, "es", "x").map((r) => r.refId), ["e1"]);
  assert.equal(planFollowupReminders([f("estimate", "e1")], { e1: 2 }, on, "es", "x").length, 0);
  const second = planFollowupReminders([f("estimate", "e1")], { e1: 1 }, on, "es", "https://cuadrix.app")[0];
  assert.equal(second.step, 2);
  assert.match(second.text, /otra vez.*https:\/\/cuadrix\.app\/e\/tok/);
  assert.equal(planFollowupReminders([f("invoice", "i1")], { i1: 2 }, on, "en", "x")[0].step, 3);
});

test("appointment reminders: tomorrow's scheduled jobs, once", () => {
  const jobs = [
    { id: "j1", title: "Pintar la sala", start_time: "08:00:00", day: "2027-01-05", status: "scheduled", customer: { id: "c", name: "Rosa Hernández", phone: "1" } },
    { id: "j2", title: "x", start_time: null, day: "2027-01-06", status: "scheduled", customer: { id: "c", name: "R", phone: "1" } },
    { id: "j3", title: "x", start_time: null, day: "2027-01-05", status: "canceled", customer: { id: "c", name: "R", phone: "1" } },
  ];
  const r = planAppointmentReminders(jobs, "2027-01-05", new Set(), on, "es", () => "8:00 a. m.");
  assert.equal(r.length, 1);
  assert.equal(r[0].text, "Hola Rosa, le recordamos que vamos mañana a las 8:00 a. m. para pintar la sala. Si necesita cambiar algo, contésteme aquí.");
  assert.equal(planAppointmentReminders(jobs, "2027-01-05", new Set(["j1"]), on, "es", String).length, 0);
  assert.equal(planAppointmentReminders(jobs, "2027-01-05", new Set(), { ...on, appointments: false }, "es", String).length, 0);
});

test("inside the approved WhatsApp message, one greeting and one ask for a reply", () => {
  const v = { name: "Sarah M", number: 3, link: "https://x/e/1", when: "at 8:00 AM", job: "fence" };
  assert.equal(insideTemplate(reminderText("appointment", "en", { ...v, link: undefined }), v.name),
    "A reminder that we're coming tomorrow at 8:00 AM for fence. If you need to change anything, please let us know.");
  assert.equal(insideTemplate(reminderText("appointment", "es", { ...v, link: undefined, when: "a las 8:00 a. m.", job: "la cerca" }), v.name),
    "Le recordamos que vamos mañana a las 8:00 a. m. para la cerca. Si necesita cambiar algo, avísenos por favor.");
  // With the customer's link to the job, they ask for another day there.
  const j = { ...v, link: "https://x/j/1" };
  assert.match(insideTemplate(reminderText("appointment", "en", j), v.name), /^A reminder.* for fence\. Need to reschedule\? Ask here: https:\/\/x\/j\/1$/);
  assert.match(insideTemplate(reminderText("appointment", "es", j), v.name), /¿Necesita cambiar el día\? Pídalo aquí: https:\/\/x\/j\/1$/);
  assert.match(insideTemplate(reminderText("estimate", "es", v), v.name), /^¿Pudo ver el presupuesto #3\?/);
  for (const kind of ["estimate", "invoice", "review", "appointment"] as const) for (const lang of ["en", "es"] as const) {
    assert.doesNotMatch(insideTemplate(reminderText(kind, lang, v), v.name), /^(Hi|Hola)|reply here|contésteme/);
  }
});

test("reminder words", () => {
  assert.match(reminderText("invoice", "en", { name: "Sarah M", number: 3, link: "L" }), /^Hi Sarah, a friendly reminder about invoice #3/);
});

test("review requests: once per customer, after 12 hours, within 14 days, needs the link", () => {
  const now = new Date("2027-01-10T15:00:00Z");
  const c = (id: string, phone = "1") => ({ id, name: "Ana López", phone });
  const settings = { ...on, reviews: true, review_link: "https://g.page/r/abc/review" };
  const moments = [
    { at: "2027-01-09T20:00:00Z", customer: c("a") }, // yesterday: ask
    { at: "2027-01-09T21:00:00Z", customer: c("a") }, // same customer, second job: once
    { at: "2027-01-10T10:00:00Z", customer: c("b") }, // 5 hours ago: wait
    { at: "2026-12-20T10:00:00Z", customer: c("d") }, // 3 weeks ago: too late
    { at: "2027-01-08T10:00:00Z", customer: c("e", "") }, // no phone
    { at: "2027-01-08T10:00:00Z", customer: c("f") }, // already asked
  ];
  const r = planReviewRequests(moments, new Set(["f"]), settings, "es", now);
  assert.deepEqual(r.map((x) => x.refId), ["a"]);
  assert.equal(r[0].kind, "review");
  assert.match(r[0].text, /^Hola Ana, .*reseña en Google.*https:\/\/g\.page\/r\/abc\/review$/);
  assert.equal(planReviewRequests(moments, new Set(), { ...settings, review_link: "" }, "es", now).length, 0);
  assert.equal(planReviewRequests(moments, new Set(), { ...settings, reviews: false }, "es", now).length, 0);
  assert.match(reminderText("review", "en", { name: "Ana", link: "L" }), /Google review/);
});

test("review link must be a plain https link", () => {
  assert.equal(cleanReviewLink("  https://g.page/r/abc/review "), "https://g.page/r/abc/review");
  assert.equal(cleanReviewLink(""), "");
  assert.equal(cleanReviewLink("http://g.page/x"), null);
  assert.equal(cleanReviewLink("javascript:alert(1)"), null);
  assert.equal(cleanReviewLink("https://a b"), null);
});

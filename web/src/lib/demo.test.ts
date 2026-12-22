// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanDemoText, isDemoEmail } from "./demo.ts";
import { DEMO_CREW, DEMO_CUSTOMERS, DEMO_ESTIMATES, DEMO_EXPENSES, DEMO_JOBS, DEMO_INVOICES, DEMO_NOTES, DEMO_TRADES, demoTexts, fitDays, lineTotal } from "./demo-seed.ts";
import { CUSTOMER_SOURCES } from "../config/sources.ts";

test("only demo logins count as demo", () => {
  assert.equal(isDemoEmail("1234@demo.cuadrix.app"), true);
  assert.equal(isDemoEmail("1234@DEMO.cuadrix.app"), true);
  assert.equal(isDemoEmail("owner@gmail.com"), false);
  assert.equal(isDemoEmail("demo.cuadrix.app@gmail.com"), false);
  assert.equal(isDemoEmail(null), false);
});

test("names from a demo link are cleaned", () => {
  assert.equal(cleanDemoText("  Luis   Family <b>Construction</b> "), "Luis Family bConstruction/b");
  assert.equal(cleanDemoText("x".repeat(200)).length, 80);
  assert.equal(cleanDemoText(null), "");
});

test("sample data points at real customers and estimates", () => {
  const customers = new Set(DEMO_CUSTOMERS.map((c) => c.key));
  const estimates = new Set(DEMO_ESTIMATES.map((e) => e.key));
  for (const e of DEMO_ESTIMATES) assert.ok(customers.has(e.customer), e.key);
  for (const i of DEMO_INVOICES) assert.ok(estimates.has(i.estimate), i.estimate);
  for (const n of DEMO_NOTES) assert.ok(customers.has(n.customer), n.customer);
  for (const c of DEMO_CUSTOMERS) assert.ok((CUSTOMER_SOURCES as readonly string[]).includes(c.source), c.source);
  for (const t of DEMO_TRADES) assert.match(t, /^[a-z_]{2,30}$/);
  const crew = new Set(DEMO_CREW.map((c) => c.key));
  for (const j of DEMO_JOBS) {
    assert.ok(customers.has(j.customer), j.key);
    if (j.estimate) assert.equal(DEMO_ESTIMATES.find((e) => e.key === j.estimate)?.status, "accepted", j.key);
    for (const c of j.crew) assert.ok(crew.has(c), c);
  }
});

test("demo receipts are on demo jobs", () => {
  for (const x of DEMO_EXPENSES) assert.ok(DEMO_JOBS.some((j) => j.key === x.job && j.status !== "scheduled"), x.job);
});

test("the demo always has a job today", () => {
  assert.ok(DEMO_JOBS.some((j) => j.status !== "done" && j.day <= 0 && j.day + j.days > 0));
});

test("invoices only bill accepted estimates, and deposits are less than the job", () => {
  for (const i of DEMO_INVOICES) {
    const est = DEMO_ESTIMATES.find((e) => e.key === i.estimate)!;
    assert.equal(est.status, "accepted", i.estimate);
    if (i.kind === "deposit") assert.ok(i.depositCents! > 0 && i.depositCents! < lineTotal(est.lines));
  }
  for (const e of DEMO_ESTIMATES) for (const l of e.lines) {
    assert.ok(l.qty > 0 && l.cents >= 0 && l.es && l.en, e.key);
  }
});

test("'Para hoy' has something to show on day one", () => {
  // Same waits as the real app: estimates after 3 days, invoices after 5.
  const estimates = DEMO_ESTIMATES.filter((e) => e.status === "sent" && e.sentDays >= 3);
  const invoices = DEMO_INVOICES.filter((i) => !i.paid && i.createdDays >= 5);
  assert.ok(estimates.length + invoices.length >= 3);
});

test("this month's money stays inside the month", () => {
  assert.equal(fitDays(10, new Date(2027, 0, 3)), 2);
  assert.equal(fitDays(10, new Date(2027, 0, 1)), 0);
  assert.equal(fitDays(10, new Date(2027, 0, 25)), 10);
  assert.equal(fitDays(40, new Date(2027, 0, 3)), 40);
});

test("every sample estimate reads in both languages", () => {
  for (const e of DEMO_ESTIMATES) {
    const customerLang = DEMO_CUSTOMERS.find((c) => c.key === e.customer)!.language;
    const texts = demoTexts(e, customerLang);
    assert.equal(texts[customerLang].title, e.title);
    assert.equal(texts[customerLang].message, e.message);
    assert.notEqual(texts.es.title, texts.en.title);
    assert.equal(texts.es.lines.length, e.lines.length);
    assert.equal(texts.en.lines.length, e.lines.length);
  }
  // A job made from an estimate carries its Spanish title, so it switches with the app.
  for (const j of DEMO_JOBS) {
    const e = j.estimate && DEMO_ESTIMATES.find((x) => x.key === j.estimate);
    if (e) assert.equal(j.title, demoTexts(e, "en").es.title);
  }
});

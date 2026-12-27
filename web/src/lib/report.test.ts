// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildReport, periodRange } from "./report.ts";

const now = new Date(2027, 2, 15, 12); // March 15, 2027
const inv = (over: object) => ({
  customer_id: "c1", status: "paid", total_cents: 100_000, tax_cents: 8_000, paid_at: new Date(2027, 2, 3).toISOString(),
  paid_method: "zelle", stripe_fee_cents: null, platform_fee_cents: 0, ...over,
});
const est = (status: string, total = 100_000) => ({ status, total_cents: total, sent_at: new Date(2027, 2, 2).toISOString(), responded_at: null, created_at: new Date(2027, 2, 1).toISOString() });

test("periods start at midnight in New York, in winter and summer", () => {
  assert.equal(periodRange("month", now).from.toISOString(), "2027-03-01T05:00:00.000Z");
  assert.equal(periodRange("month", now).to.toISOString(), "2027-04-01T04:00:00.000Z");
  assert.equal(periodRange("last_month", now).from.toISOString(), "2027-02-01T05:00:00.000Z");
  assert.equal(periodRange("year", now).from.toISOString(), "2027-01-01T05:00:00.000Z");
  // January's "last month" is December of the year before.
  assert.equal(periodRange("last_month", new Date("2027-01-10T15:00:00Z")).from.toISOString(), "2026-12-01T05:00:00.000Z");
});

test("a payment on the last evening of the month counts in that month", () => {
  const evening = new Date("2027-01-01T01:30:00Z"); // 8:30 PM Dec 31 in New York
  const r = periodRange("month", evening);
  assert.equal(r.from.toISOString(), "2026-12-01T05:00:00.000Z");
  assert.ok(evening >= r.from && evening < r.to);
});

test("money collected, by method, tax and fees; owed is always now", () => {
  const r = buildReport({
    estimates: [],
    invoices: [
      inv({}),
      inv({ paid_method: "card", total_cents: 50_000, tax_cents: 0, stripe_fee_cents: 1_480, platform_fee_cents: 250 }),
      inv({ paid_at: new Date(2027, 1, 20).toISOString() }), // last month
      inv({ status: "open", paid_at: null, paid_method: null }),
    ],
    customers: [],
  }, "month", now);
  assert.equal(r.collected, 150_000);
  assert.deepEqual(r.byMethod, [["zelle", 100_000], ["card", 50_000]]);
  assert.equal(r.taxCollected, 8_000);
  assert.equal(r.fees, 1_730);
  assert.equal(r.owed, 100_000);
});

test("close rate counts only answered estimates", () => {
  const r = buildReport({ estimates: [est("accepted", 300_000), est("accepted", 100_000), est("declined"), est("sent"), est("draft")], invoices: [], customers: [] }, "month", now);
  assert.equal(r.estimatesSent, 4);
  assert.equal(r.estimatesWon, 2);
  assert.equal(r.estimatesWaiting, 1);
  assert.equal(r.closeRate, 2 / 3);
  assert.equal(r.averageJob, 200_000);
});

test("sources: new customers and the money they brought", () => {
  const r = buildReport({
    estimates: [],
    invoices: [inv({ customer_id: "old" })],
    customers: [
      { id: "a", source: "facebook", created_at: new Date(2027, 2, 5).toISOString() },
      { id: "old", source: "referral", created_at: new Date(2026, 5, 1).toISOString() },
      { id: "z", source: "google", created_at: new Date(2026, 5, 1).toISOString() },
    ],
  }, "month", now);
  assert.deepEqual(r.sources, [["referral", { customers: 0, paid: 100_000 }], ["facebook", { customers: 1, paid: 0 }]]);
});

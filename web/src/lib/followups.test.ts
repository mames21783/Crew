// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { dueFollowups, type FollowupSource } from "./followups.ts";

const now = new Date("2027-01-10T15:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 3600 * 1000).toISOString();
const base = (over: Partial<FollowupSource>): FollowupSource => ({
  id: "x", number: 1, title: "", total_cents: 100_000, public_token: "t",
  sent_at: daysAgo(1), viewed_at: null, followup_at: null, created_at: daysAgo(1),
  valid_until: null, customers: null, ...over,
});

test("a fresh estimate is not due yet", () => {
  assert.equal(dueFollowups([base({})], [], now).length, 0);
});

test("an estimate with no answer after 3 days is due", () => {
  const [f] = dueFollowups([base({ sent_at: daysAgo(4) })], [], now);
  assert.equal(f.kind, "estimate");
  assert.equal(f.daysWaiting, 4);
  assert.equal(f.viewed, false);
});

test("a recent nudge hides it for a few days", () => {
  assert.equal(dueFollowups([base({ sent_at: daysAgo(10), followup_at: daysAgo(1) })], [], now).length, 0);
  assert.equal(dueFollowups([base({ sent_at: daysAgo(10), followup_at: daysAgo(3) })], [], now).length, 1);
});

test("an estimate about to run out shows up early, but not one already expired", () => {
  const [f] = dueFollowups([base({ valid_until: "2027-01-11" })], [], now);
  assert.equal(f.expiresInDays, 1);
  assert.equal(dueFollowups([base({ sent_at: daysAgo(9), valid_until: "2027-01-05" })], [], now).length, 0);
});

test("unpaid invoices wait 5 days and come before estimates", () => {
  assert.equal(dueFollowups([], [base({ sent_at: daysAgo(4) })], now).length, 0);
  const list = dueFollowups(
    [base({ id: "e", sent_at: daysAgo(5), total_cents: 900_000, viewed_at: daysAgo(2) })],
    [base({ id: "i", sent_at: daysAgo(6) })],
    now,
  );
  assert.deepEqual(list.map((f) => f.id), ["i", "e"]);
});

test("a customer who opened the estimate ranks above one who didn't", () => {
  const list = dueFollowups(
    [base({ id: "a", sent_at: daysAgo(5) }), base({ id: "b", sent_at: daysAgo(5), viewed_at: daysAgo(1) })],
    [], now,
  );
  assert.deepEqual(list.map((f) => f.id), ["b", "a"]);
});

test("an estimate good until today still counts today, through the evening in New York", () => {
  const evening = new Date("2027-01-12T01:30:00Z"); // 8:30 PM Jan 11
  const [f] = dueFollowups([base({ valid_until: "2027-01-11" })], [], evening);
  assert.equal(f.expiresInDays, 0);
});

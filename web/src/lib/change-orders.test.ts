import { test } from "node:test";
import assert from "node:assert/strict";
import { changeLines, jobTotal } from "./change-orders.ts";

const changes = [
  { status: "complete", amount_cents: 10000 }, { status: "signed", amount_cents: 25000 },
  { status: "sent", amount_cents: 5000 }, { status: "declined", amount_cents: 900 }, { status: "void", amount_cents: 800 },
];

test("only changes the customer signed count in the total", () => {
  assert.equal(jobTotal({ status: "accepted", total_cents: 51749, changes }), 86749);
  assert.equal(jobTotal({ status: "accepted", total_cents: 51749, changes: [{ status: "signed", amount_cents: -60000 }] }), 0);
  assert.equal(jobTotal({ status: "accepted", total_cents: 51749 }), 51749);
  assert.equal(jobTotal({ status: "sent", total_cents: 51749, changes }), 51749);
});

test("the list shows what needs the owner first, and never canceled or declined changes", () => {
  assert.deepEqual(changeLines({ status: "accepted", changes }), [
    { state: "signed", count: 1, cents: 25000 }, { state: "sent", count: 1, cents: 5000 }, { state: "complete", count: 1, cents: 10000 },
  ]);
  assert.deepEqual(changeLines({ status: "sent", changes }), []);
});

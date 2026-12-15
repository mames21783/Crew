// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { totals } from "./money.ts";

const items = [{ quantity: 2, unit_price_cents: 50_000 }];

test("no discount", () => {
  assert.deepEqual(totals(items, 8.375), { subtotal: 100_000, discount: 0, tax: 8_375, total: 108_375 });
});

test("percent discount comes off before tax", () => {
  assert.deepEqual(totals(items, 10, { kind: "percent", value: 10 }), { subtotal: 100_000, discount: 10_000, tax: 9_000, total: 99_000 });
});

test("dollar discount, never below zero", () => {
  assert.equal(totals(items, 0, { kind: "amount", value: 250 }).total, 75_000);
  assert.equal(totals(items, 8, { kind: "amount", value: 5_000 }).total, 0);
});

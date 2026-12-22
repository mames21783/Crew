// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { dollarsToCents, isExpenseCategory, jobProfit } from "./profit.ts";

test("profit is price minus expenses and labor", () => {
  const p = jobProfit(500000, 120000, 180000);
  assert.equal(p.costCents, 300000);
  assert.equal(p.profitCents, 200000);
  assert.equal(p.margin, 0.4);
  assert.equal(p.health, "good");
});

test("thin, loss and unknown", () => {
  assert.equal(jobProfit(100000, 50000, 40000).health, "thin");
  assert.equal(jobProfit(100000, 80000, 40000).health, "loss");
  assert.equal(jobProfit(0, 5000, 0).health, "unknown");
});

test("typed dollars", () => {
  assert.equal(dollarsToCents("$1,234.50"), 123450);
  assert.equal(dollarsToCents("abc"), 0);
  assert.equal(dollarsToCents("-5"), 0);
  assert.ok(isExpenseCategory("gas"));
  assert.ok(!isExpenseCategory("pizza"));
});

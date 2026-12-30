// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMoney, parseQuantity, tidyMoney, totals, typedNumber } from "./money.ts";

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

test("a comma for cents, as phones in Spanish type it, is never read as a hundred times more", () => {
  assert.equal(parseMoney("45,50"), 4_550);
  assert.equal(parseMoney("45,5"), 4_550);
  assert.equal(parseMoney("$1.200,50"), 120_050);
  assert.equal(parseQuantity("2,5"), 2.5);
  assert.equal(typedNumber("7,5%"), 7.5);
});

test("a comma for thousands still is one", () => {
  assert.equal(parseMoney("1,200"), 120_000);
  assert.equal(parseMoney("$12,345.67"), 1_234_567);
  assert.equal(parseQuantity("1,200"), 1_200);
  assert.equal(typedNumber("1,200"), 1_200);
});

test("anything that could be read two ways is asked for again", () => {
  for (const s of ["", "abc", "1,2,3", "12,34.5", "1.200", "-5", "."]) assert.equal(parseMoney(s), null, s);
  assert.equal(parseQuantity("0"), null);
  assert.ok(Number.isNaN(typedNumber("ciento")));
});

test("a price box shows commas, reads back the same, and leaves what isn't a price alone", () => {
  assert.equal(tidyMoney("9800"), "9,800");
  assert.equal(tidyMoney("9800.00"), "9,800");
  assert.equal(tidyMoney("$1250.5"), "1,250.50");
  assert.equal(tidyMoney("45,50"), "45.50");
  assert.equal(tidyMoney(""), "");
  assert.equal(tidyMoney("abc"), "abc");
  assert.equal(parseMoney(tidyMoney("1234567.89")), 123_456_789);
});

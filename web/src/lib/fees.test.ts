import { test } from "node:test";
import assert from "node:assert/strict";
import { cuadrixFee, feeBreakdown, stripeFee } from "./fees.ts";

test("card: Stripe 2.9% + 30¢, Cuadrix 0.5%", () => {
  assert.deepEqual(feeBreakdown(100000, "card"), { total: 100000, stripe: 2930, cuadrix: 500, net: 96570 });
});

test("bank: Stripe 0.8% capped at $5, no Cuadrix fee", () => {
  assert.equal(stripeFee(10000, "bank"), 80);
  assert.equal(stripeFee(500000, "bank"), 500);
  assert.equal(cuadrixFee(500000, "bank"), 0);
  assert.equal(feeBreakdown(500000, "bank").net, 499500);
});

test("Cuadrix fee rounds to the cent", () => {
  assert.equal(cuadrixFee(12345, "card"), 62);
  assert.equal(cuadrixFee(0, "card"), 0);
});

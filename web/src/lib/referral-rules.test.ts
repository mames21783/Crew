import { test } from "node:test";
import assert from "node:assert/strict";
import { makeCode, nextReward, phoneDigits, tierMonths, totalCreditCents } from "./referral-rules.ts";

test("tiers: 1 = 3 months, 3 = 6, 5 = 12", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(tierMonths), [0, 3, 3, 6, 6, 12, 12]);
});

test("credit matches the referred plans (Michael's example)", () => {
  // 3 Solo, 1 Cuadrilla, 1 Empresa: average $65, 12 months = $780.
  assert.equal(totalCreditCents([2900, 2900, 2900, 7900, 15900]), 78000);
});

test("one Empresa referral earns 3 months of Empresa", () => {
  assert.equal(totalCreditCents([15900]), 47700);
});

test("each referral after 5 adds 2 months of its own plan", () => {
  assert.equal(totalCreditCents([2900, 2900, 2900, 2900, 2900, 15900]), 12 * 2900 + 2 * 15900);
});

test("no referrals, no credit", () => {
  assert.equal(totalCreditCents([]), 0);
});

test("next reward", () => {
  assert.deepEqual(nextReward(0), { more: 1, months: 3 });
  assert.deepEqual(nextReward(1), { more: 2, months: 6 });
  assert.deepEqual(nextReward(4), { more: 1, months: 12 });
  assert.deepEqual(nextReward(7), { more: 1, months: 2 });
});

test("phone digits keep the last 10", () => {
  assert.equal(phoneDigits("+1 (914) 555-0101"), "9145550101");
  assert.equal(phoneDigits(""), "");
});

test("codes are 8 safe characters", () => {
  const code = makeCode();
  assert.match(code, /^[A-HJ-NP-Z2-9]{8}$/);
});

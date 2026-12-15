import { test } from "node:test";
import assert from "node:assert/strict";
import { aiCostMicros, microsToCents, voiceCostMicros } from "./costs.ts";

test("AI cost uses the per-token prices", () => {
  // 1,000 input ($0.004) + 500 output ($0.01) = $0.014 = 14,000 micros
  assert.equal(aiCostMicros({ input_tokens: 1000, output_tokens: 500 }), 14_000);
  // Cache reads are cheap: 10,000 tokens = $0.002
  assert.equal(aiCostMicros({ cache_read_input_tokens: 10_000 }), 2_000);
  assert.equal(aiCostMicros({}), 0);
});

test("voice cost is per minute", () => {
  assert.equal(voiceCostMicros(60), 9_200);
  assert.equal(voiceCostMicros(30), 4_600);
});

test("micros to cents", () => {
  assert.equal(microsToCents(1_000_000), 100);
  assert.equal(microsToCents(14_000), 1);
});

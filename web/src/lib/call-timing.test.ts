import { test } from "node:test";
import assert from "node:assert/strict";
import { addTiming, timingText, type CallTiming } from "./call-timing.ts";

test("call timing keeps the average and the slowest", () => {
  const t: CallTiming = {};
  assert.ok(addTiming(t, "heard", 500));
  assert.ok(addTiming(t, "heard", 1500));
  assert.ok(!addTiming(t, "heard", -3));
  assert.ok(!addTiming(t, "heard", 90_000));
  assert.equal(timingText(t, "heard"), "1.0 s (slowest 1.5 s)");
  assert.equal(timingText(t, "spoken"), "–");
  assert.equal(timingText(null, "heard"), "–");
});

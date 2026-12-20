import { test } from "node:test";
import assert from "node:assert/strict";
import { CEILING_NOTE_PREFIX, LIFTED_NOTE_PREFIX, ceilingState, DAILY_SPEND_CEILING_MICROS, NEW_CHATS_PER_DAY, overSpendCeiling, tooManyNewChats } from "./safety-rules.ts";

test("a heavy owner's day is far below the ceiling", () => {
  // 60 AI estimates at ~5¢ and 2 hours of voice at ~0.8¢ a minute, plus 100 WhatsApp messages.
  const day = [...Array(60).fill(50_000), ...Array(120).fill(8_000), ...Array(100).fill(8_400)];
  assert.equal(overSpendCeiling(day), false);
});

test("reaching $25 in a day trips the ceiling", () => {
  assert.equal(overSpendCeiling([DAILY_SPEND_CEILING_MICROS - 1]), false);
  assert.equal(overSpendCeiling([DAILY_SPEND_CEILING_MICROS - 1, 1]), true);
});

test("bad values are ignored, numbers as text count", () => {
  assert.equal(overSpendCeiling([null, undefined, "abc", -5_000_000, String(DAILY_SPEND_CEILING_MICROS)]), true);
});

test("new WhatsApp chats stop at the daily limit", () => {
  assert.equal(tooManyNewChats(NEW_CHATS_PER_DAY - 1), false);
  assert.equal(tooManyNewChats(NEW_CHATS_PER_DAY), true);
});

test("paused until the founder taps Unpause, then lifted for the day", () => {
  assert.equal(ceilingState([]), "ok");
  assert.equal(ceilingState([{ body: "Called him", created_at: "2026-12-20T10:00:00Z" }]), "ok");
  const hit = { body: `${CEILING_NOTE_PREFIX}: over $25`, created_at: "2026-12-20T10:00:00Z" };
  assert.equal(ceilingState([hit]), "paused");
  assert.equal(ceilingState([hit, { body: `${LIFTED_NOTE_PREFIX} by the founder`, created_at: "2026-12-20T11:00:00Z" }]), "lifted");
});

// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { canInvite, isInviteToken, newInviteToken, seatLimit } from "./crew-rules.ts";

test("pilot owners can have up to 15 people", () => {
  assert.deepEqual(seatLimit(null, null), { seats: 15, extraAllowed: false });
  assert.ok(canInvite(14, seatLimit(null, "pilot")));
  assert.ok(!canInvite(15, seatLimit(null, "pilot")));
});

test("paying plans follow their user count", () => {
  assert.ok(!canInvite(1, seatLimit("solo", "active")));
  assert.ok(canInvite(4, seatLimit("cuadrilla", "active")));
  assert.ok(!canInvite(5, seatLimit("cuadrilla", "trialing")));
  // Empresa can add people past 15 ($5 each).
  assert.ok(canInvite(20, seatLimit("empresa", "active")));
});

test("a canceled plan falls back to the pilot limit", () => {
  assert.equal(seatLimit("solo", "canceled").seats, 15);
});

test("invite tokens", () => {
  const t = newInviteToken();
  assert.ok(isInviteToken(t));
  assert.ok(!isInviteToken("short"));
  assert.ok(!isInviteToken("x".repeat(31) + "/"));
});

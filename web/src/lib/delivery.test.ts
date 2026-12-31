import assert from "node:assert/strict";
import { test } from "node:test";
import { deliveryOf } from "./delivery.ts";

const at = "2026-12-30T12:00:00Z";
const now = new Date(at).getTime() + 10_000;
const of = (status: "queued" | "sent" | "delivered" | "read" | "failed" | "demo", phone = "(914) 555-0142") =>
  deliveryOf({ status, created_at: at }, "+19145550142", phone, now);

test("accepted by WhatsApp is not the same as arrived", () => {
  assert.equal(of("queued")?.state, "waiting");
  assert.equal(of("sent")?.state, "waiting");
  assert.equal(of("delivered")?.state, "arrived");
  assert.equal(of("read")?.state, "arrived");
  assert.equal(of("failed")?.state, "failed");
});

test("nothing to say when it didn't go from the Cuadrix number, or in the demo", () => {
  assert.equal(deliveryOf(null, "", "9145550142"), null);
  assert.equal(of("demo"), null);
});

test("knows when the number was corrected afterwards", () => {
  assert.equal(of("failed")?.corrected, false);
  assert.equal(of("failed", "914-555-0143")?.corrected, true);
  assert.equal(of("failed", "")?.corrected, false);
});

test("stops looking after a few minutes", () => {
  assert.equal(of("sent")?.fresh, true);
  assert.equal(deliveryOf({ status: "sent", created_at: at }, "+19145550142", "", now + 10 * 60_000)?.fresh, false);
});

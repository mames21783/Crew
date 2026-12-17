import { test } from "node:test";
import assert from "node:assert/strict";
import { formatDay } from "./dates.ts";

test("an evening payment in New York keeps its own day, not the next UTC day", () => {
  // 9:30 PM Dec 16 in New York is 2:30 AM Dec 17 UTC.
  assert.equal(formatDay("2026-12-17T02:30:00Z", "en"), "Dec 16, 2026");
  assert.equal(formatDay("2026-12-17T02:30:00Z", "en", "long"), "December 16, 2026");
});

test("date-only values show that calendar day", () => {
  assert.equal(formatDay("2027-01-05", "en"), "Jan 5, 2027");
});

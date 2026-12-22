import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarDaysAgo, formatDay } from "./dates.ts";

test("an evening payment in New York keeps its own day, not the next UTC day", () => {
  // 9:30 PM Dec 16 in New York is 2:30 AM Dec 17 UTC.
  assert.equal(formatDay("2026-12-17T02:30:00Z", "en"), "Dec 16, 2026");
  assert.equal(formatDay("2026-12-17T02:30:00Z", "en", "long"), "December 16, 2026");
});

test("date-only values show that calendar day", () => {
  assert.equal(formatDay("2027-01-05", "en"), "Jan 5, 2027");
});

test("days ago counts New York calendar days, not 24-hour stretches", () => {
  const now = new Date("2026-12-22T15:02:00Z"); // 10:02 AM Dec 22 in New York
  assert.equal(calendarDaysAgo("2026-12-22T03:16:00Z", now), 1); // Dec 21, 10:16 PM: yesterday
  assert.equal(calendarDaysAgo("2026-12-22T05:03:00Z", now), 0); // Dec 22, 12:03 AM: today
  assert.equal(calendarDaysAgo("2026-12-20T18:49:00Z", now), 2);
  // Across the November clock change.
  assert.equal(calendarDaysAgo("2026-11-01T04:30:00Z", new Date("2026-11-02T05:30:00Z")), 1);
});

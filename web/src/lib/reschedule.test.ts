// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { jobSpeech, readRequest } from "./reschedule.ts";

const now = new Date("2026-12-31T03:00:00Z"); // Dec 30, 10 PM in New York

test("a day or a few words is enough, never a day already gone", () => {
  assert.deepEqual(readRequest("2027-01-04", "", now), { day: "2027-01-04", note: "" });
  assert.deepEqual(readRequest("", "  afternoons ", now), { day: null, note: "afternoons" });
  assert.deepEqual(readRequest("2026-12-30", "", now), { day: "2026-12-30", note: "" });
  assert.deepEqual(readRequest("2026-12-29", "x", now), { error: "rescheduleDayPast" });
  assert.deepEqual(readRequest("", " ", now), { error: "rescheduleNeeded" });
  assert.deepEqual(readRequest("not a day", null, now), { error: "rescheduleNeeded" });
  assert.equal((readRequest(null, "a".repeat(900), now) as { note: string }).note.length, 500);
});

test("read out loud: how to ask only while they can", () => {
  const v = { name: "Ana", business: "Ames", phone: "", lang: "en" as const, when: "January 4, 2027 at 8:00 AM", address: "1 Main St", note: "", canAsk: true };
  assert.ok(jobSpeech(v).some((s) => /Send my request/.test(s)));
  assert.ok(!jobSpeech({ ...v, canAsk: false, note: "This job was canceled.", when: "" }).some((s) => /scheduled|request/.test(s)));
});

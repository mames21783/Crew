// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, addMonths, dayOfJob, formatTime, isIsoDay, isOnDay, jobsForDay, lastDay, mondayOf, monthGrid, todayIso } from "./schedule.ts";

test("adds days across months and years", () => {
  assert.equal(addDays("2026-12-30", 3), "2027-01-02");
  assert.equal(addDays("2027-03-01", -1), "2027-02-28");
});

test("monday of the week", () => {
  assert.equal(mondayOf("2026-12-20"), "2026-12-14"); // Sunday
  assert.equal(mondayOf("2026-12-21"), "2026-12-21"); // Monday
});

test("multi-day jobs show on each of their days", () => {
  const job = { day: "2027-01-04", days: 3 };
  assert.equal(lastDay(job), "2027-01-06");
  assert.ok(isOnDay(job, "2027-01-05"));
  assert.ok(!isOnDay(job, "2027-01-07"));
  assert.deepEqual(dayOfJob(job, "2027-01-05"), { n: 2, of: 3 });
  assert.equal(dayOfJob({ day: "2027-01-04", days: 1 }, "2027-01-04"), null);
});

test("a day's jobs: by start time, no-time last, canceled hidden", () => {
  const jobs = [
    { id: "c", day: "2027-01-04", start_time: null, status: "scheduled" as const },
    { id: "b", day: "2027-01-04", start_time: "13:00:00", status: "scheduled" as const },
    { id: "a", day: "2027-01-03", days: 2, start_time: "08:00:00", status: "started" as const },
    { id: "x", day: "2027-01-04", start_time: "07:00:00", status: "canceled" as const },
  ];
  assert.deepEqual(jobsForDay(jobs, "2027-01-04").map((j) => j.id), ["a", "b", "c"]);
});

test("today is the New York day, not UTC", () => {
  // 11 PM in New York on Dec 31 is already Jan 1 in UTC.
  assert.equal(todayIso(new Date("2027-01-01T04:00:00Z")), "2026-12-31");
});

test("times and dates", () => {
  assert.match(formatTime("08:30:00", "en"), /8:30/);
  assert.equal(formatTime(null, "es"), "");
  assert.ok(isIsoDay("2027-02-28"));
  assert.ok(!isIsoDay("2027-02-30"));
  assert.ok(!isIsoDay("tomorrow"));
});

test("months: whole weeks, Monday first, across the new year", () => {
  assert.equal(addMonths("2026-12-31", 1), "2027-01-01");
  assert.equal(addMonths("2027-01-31", -1), "2026-12-01");
  assert.equal(addMonths("2027-01-31", 1), "2027-02-01");
  const dec = monthGrid("2026-12-15");
  assert.equal(dec[0], "2026-11-30");
  assert.equal(dec.at(-1), "2027-01-03");
  assert.equal(monthGrid("2027-02-10").length, 28); // starts on a Monday, ends on a Sunday
});

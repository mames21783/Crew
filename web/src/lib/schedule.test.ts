// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, dayOfJob, formatTime, isIsoDay, isOnDay, jobsForDay, lastDay, mondayOf, startPassed, todayIso } from "./schedule.ts";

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

test("a start time that already went by, in New York", () => {
  const night = new Date("2026-12-30T03:07:00Z"); // Dec 29, 10:07 PM in New York
  assert.equal(startPassed({ day: "2026-12-29", start_time: "08:00:00" }, night), true);
  assert.equal(startPassed({ day: "2026-12-29", start_time: null }, night), false);
  assert.equal(startPassed({ day: "2026-12-30", start_time: "08:00:00" }, night), false);
  assert.equal(startPassed({ day: "2026-12-28", start_time: null }, night), true);
});

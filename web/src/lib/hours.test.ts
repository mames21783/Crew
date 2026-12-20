// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { entryDay, entryHours, formatHours, jobLaborCents, payrollCsv, summarizeWeek, type TimeEntry } from "./hours.ts";

const e = (id: string, who: string, from: string, to: string | null, job: string | null = null): TimeEntry =>
  ({ id, crew_member_id: who, job_id: job, clock_in: from, clock_out: to });

test("shift hours, and an open shift counts to now but stops at 16 hours", () => {
  assert.equal(entryHours(e("1", "a", "2027-01-04T13:00:00Z", "2027-01-04T21:30:00Z")), 8.5);
  const now = new Date("2027-01-04T15:00:00Z");
  assert.equal(entryHours(e("2", "a", "2027-01-04T13:00:00Z", null), now), 2);
  assert.equal(entryHours(e("3", "a", "2027-01-01T13:00:00Z", null), now), 16);
});

test("a late shift belongs to the New York day it started", () => {
  assert.equal(entryDay({ clock_in: "2027-01-05T02:00:00Z" }), "2027-01-04");
});

test("overtime after 40 hours is paid 1.5x", () => {
  const days = ["04", "05", "06", "07", "08"].map((d, i) => e(String(i), "a", `2027-01-${d}T12:00:00Z`, `2027-01-${d}T21:00:00Z`));
  const s = summarizeWeek("a", days, 2000);
  assert.equal(s.hours, 45);
  assert.equal(s.overtime, 5);
  assert.equal(s.pay, 40 * 2000 + 5 * 3000);
});

test("labor cost of a job uses each person's rate", () => {
  const entries = [e("1", "a", "2027-01-04T13:00:00Z", "2027-01-04T17:00:00Z", "j"), e("2", "b", "2027-01-04T13:00:00Z", "2027-01-04T15:00:00Z", "j")];
  assert.deepEqual(jobLaborCents(entries, { a: 3000, b: 2000 }), { hours: 6, cents: 4 * 3000 + 2 * 2000 });
});

test("payroll file: one row per shift, a total per person, formulas made safe", () => {
  const csv = payrollCsv([e("1", "a", "2027-01-04T13:00:00Z", "2027-01-04T21:00:00Z", "j")],
    [{ id: "a", name: "=Pedro, Jr.", hourly_cents: 2500 }], { j: "Paint \"blue\" room" });
  const lines = csv.trim().split("\r\n");
  assert.equal(lines.length, 3);
  assert.match(lines[1], /^"'=Pedro, Jr\.",2027-01-04,08:00 AM,04:00 PM,8\.00,"Paint ""blue"" room",25\.00/);
  assert.match(lines[2], /TOTAL.*,8\.00,0\.00,200\.00,Hourly,,1$/);
});

test("hours read naturally", () => {
  assert.equal(formatHours(7.5, "es"), "7 h 30 min");
  assert.equal(formatHours(8, "en"), "8h");
});

test("New York times to UTC, winter and summer", async () => {
  const { nyToIso, nyTime } = await import("./hours.ts");
  assert.equal(nyToIso("2027-01-04", "08:00"), "2027-01-04T13:00:00.000Z");
  assert.equal(nyToIso("2027-07-04", "08:00"), "2027-07-04T12:00:00.000Z");
  assert.equal(nyTime("2027-01-04T13:00:00Z"), "08:00");
});

test("day rate: pay per day worked, split across that day's jobs", async () => {
  const { summarizeWeek, jobLaborCents, payrollCsv } = await import("./hours.ts");
  const daily = { pay_type: "daily" as const, hourly_cents: 0, day_cents: 20000 };
  const shifts = [
    e("1", "d", "2027-01-04T13:00:00Z", "2027-01-04T17:00:00Z", "j1"), // Monday: two jobs
    e("2", "d", "2027-01-04T18:00:00Z", "2027-01-04T22:00:00Z", "j2"),
    e("3", "d", "2027-01-05T13:00:00Z", "2027-01-06T01:00:00Z", "j1"), // Tuesday: 12 hours, one job
    e("4", "h", "2027-01-04T13:00:00Z", "2027-01-04T21:00:00Z", "j1"),
  ];
  const w = summarizeWeek("d", shifts, daily);
  assert.equal(w.days, 2);
  assert.equal(w.pay, 40000);
  assert.equal(w.daily, true);
  const rates = { d: daily, h: 2500 };
  // j1: half of Monday ($100) + all of Tuesday ($200) for the day worker, 8 h x $25 for the hourly one.
  assert.equal(jobLaborCents(shifts.filter((s) => s.job_id === "j1"), rates, new Date(), shifts).cents, 10000 + 20000 + 20000);
  assert.equal(jobLaborCents(shifts.filter((s) => s.job_id === "j2"), rates, new Date(), shifts).cents, 10000);
  // Without the other jobs, the job carries the whole day.
  assert.equal(jobLaborCents(shifts.filter((s) => s.job_id === "j2"), rates).cents, 20000);
  const csv = payrollCsv(shifts, [{ id: "d", name: "Dia", ...daily }], {});
  assert.match(csv.trim().split("\r\n").at(-1)!, /^Dia TOTAL,.*,400\.00,Daily,200\.00,2$/);
});

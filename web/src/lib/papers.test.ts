// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { csv1099, paperAlertStep, paperStatus, sortPapers, threshold1099Cents, totals1099 } from "./papers.ts";

test("paper status and which warning is due", () => {
  assert.deepEqual(paperStatus(null, "2027-01-10"), { state: "none", days: null });
  assert.deepEqual(paperStatus("2027-03-01", "2027-01-10"), { state: "ok", days: 50 });
  assert.deepEqual(paperStatus("2027-02-01", "2027-01-10"), { state: "soon", days: 22 });
  assert.deepEqual(paperStatus("2027-01-09", "2027-01-10"), { state: "expired", days: -1 });
  assert.equal(paperAlertStep("2027-03-01", "2027-01-10"), null);
  assert.equal(paperAlertStep("2027-02-09", "2027-01-10"), 1);
  assert.equal(paperAlertStep("2027-01-15", "2027-01-10"), 2);
  assert.equal(paperAlertStep("2027-01-10", "2027-01-10"), 2);
  assert.equal(paperAlertStep("2027-01-01", "2027-01-10"), 3);
  assert.equal(paperAlertStep("2026-11-01", "2027-01-10"), null);
  assert.deepEqual(sortPapers([{ name: "b", expires_on: null }, { name: "a", expires_on: "2027-05-01" }, { name: "c", expires_on: "2027-01-01" }]).map((p) => p.name), ["c", "a", "b"]);
});

test("1099 line: $600 through 2025, $2,000 from 2026", () => {
  assert.equal(threshold1099Cents(2025), 60_000);
  assert.equal(threshold1099Cents(2026), 200_000);
});

test("1099 totals from the time clock, contractors only flagged", () => {
  const shift = (id: string, who: string, day: string, hours: number) => ({
    id, crew_member_id: who, job_id: null, clock_in: `${day}T13:00:00Z`, clock_out: new Date(Date.parse(`${day}T13:00:00Z`) + hours * 3600_000).toISOString(),
  });
  const entries = [
    ...Array.from({ length: 12 }, (_, i) => shift(`a${i}`, "ana", `2026-0${1 + (i % 9)}-1${i % 9}`, 8)), // 96 h
    shift("b1", "beto", "2026-03-02", 10),
    shift("c1", "carla", "2026-03-02", 200),
    shift("old", "ana", "2025-12-30", 8),
  ];
  const people = [
    { id: "ana", name: "Ana", hourly_cents: 2500, employee: false, w9_on_file: false },
    { id: "beto", name: "Beto", hourly_cents: 2500, employee: false, w9_on_file: true },
    { id: "carla", name: "Carla", hourly_cents: 2500, employee: true, w9_on_file: false },
  ];
  const r = totals1099(entries, people, 2026);
  assert.deepEqual(r.map((x) => [x.id, x.hours, x.cents, x.needs1099]), [["carla", 200, 500000, false], ["ana", 96, 240000, true], ["beto", 10, 25000, false]]);
  const file = csv1099(r, 2026);
  assert.match(file, /^Name,Year,Type/);
  assert.match(file, /Ana,2026,Contractor,96\.00,25\.00,2400\.00,Yes,No,Hourly,,9/);
  assert.match(file, /Carla,2026,Employee \(W-2\),200\.00,25\.00,5000\.00,No,/);
});

test("1099 totals for day-rate people: days x day rate", () => {
  const shift = (id: string, day: string) => ({ id, crew_member_id: "dia", job_id: null, clock_in: `${day}T13:00:00Z`, clock_out: `${day}T21:00:00Z` });
  const entries = Array.from({ length: 11 }, (_, i) => shift(`d${i}`, `2026-04-${String(i + 1).padStart(2, "0")}`));
  const [r] = totals1099(entries, [{ id: "dia", name: "Dia", hourly_cents: 0, pay_type: "daily", day_cents: 20000, employee: false, w9_on_file: true }], 2026);
  assert.equal(r.days, 11);
  assert.equal(r.cents, 220000);
  assert.equal(r.needs1099, true);
  assert.match(csv1099([r], 2026), /Dia,2026,Contractor,88\.00,,2200\.00,Yes,Yes,Daily,200\.00,11/);
});

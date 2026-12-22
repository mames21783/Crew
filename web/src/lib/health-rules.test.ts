import { test } from "node:test";
import assert from "node:assert/strict";
import { backupTrouble, digestLine, errorFingerprint, isNoise, newlyQuiet, normalizeMessage, topFrame, weekOf, weeklyValues, worthSending } from "./health-rules.ts";

test("noise is not an app bug", () => {
  assert.ok(isNoise("ResizeObserver loop completed with undelivered notifications."));
  assert.ok(isNoise("Script error."));
  assert.ok(isNoise("NEXT_REDIRECT;replace;/login;307;"));
  assert.ok(isNoise("TypeError: Load failed"));
  assert.ok(isNoise("x is undefined", "at foo (chrome-extension://abc/x.js:1:1)"));
  assert.ok(!isNoise("Cannot read properties of undefined (reading 'total_cents')"));
});

test("the same error gets the same fingerprint", () => {
  const a = errorFingerprint("phone", "Estimate 3f9a1c2b-1111-2222-3333-444455556666 not found (12)", "at loadEstimate (app.js:10:4)");
  const b = errorFingerprint("phone", "Estimate 9e8d7c6b-1111-2222-3333-444455556666 not found (99)", "at loadEstimate (app.js:88:9)");
  assert.equal(a, b);
  assert.notEqual(a, errorFingerprint("server", "Estimate x not found", "at loadEstimate (app.js:10:4)"));
  assert.equal(normalizeMessage("see https://x.y/a?b=1 now 42"), "see <url> now #");
  assert.equal(topFrame("Error: x\n    at async Object.<anonymous> (a.js)\n    at buildReport (report.ts:3:1)"), "buildReport");
  assert.equal(topFrame("render@https://cuadrix.app/_next/x.js:1:2"), "render");
});

test("quiet owners are told once per quiet spell", () => {
  const now = new Date("2026-12-20T14:00:00Z");
  const rows = [
    { business_id: "a", name: "A", last_seen_at: "2026-12-14T10:00:00Z", quiet_alerted_at: null },
    { business_id: "b", name: "B", last_seen_at: "2026-12-10T10:00:00Z", quiet_alerted_at: "2026-12-16T13:00:00Z" },
    { business_id: "c", name: "C", last_seen_at: "2026-12-19T10:00:00Z", quiet_alerted_at: null },
    { business_id: "d", name: "D", last_seen_at: "2026-12-10T10:00:00Z", quiet_alerted_at: "2026-12-01T13:00:00Z" },
  ];
  assert.deepEqual(newlyQuiet(rows, now).map((r) => [r.business_id, r.days]), [["d", 10], ["a", 6]]);
});

test("the daily note to Michael", () => {
  assert.equal(digestLine({ quiet: [], newProblems: 0, newErrors: 0 }), "");
  assert.equal(
    digestLine({ quiet: [{ name: "Rivera Painting", days: 6 }], newProblems: 2, newErrors: 1 }),
    "1 owner quiet 5+ days: Rivera Painting (6 days) · 2 new problem reports · 1 app error to look at",
  );
});

test("a missing or untested backup reaches Michael", () => {
  const now = new Date("2026-12-24T14:00:00Z");
  const ok = { saved_at: "2026-12-24T07:30:00Z", restore_tested_at: "2026-12-24T07:36:00Z", warning: "" };
  const before = { saved_at: "2026-12-23T07:30:00Z", restore_tested_at: "2026-12-23T07:36:00Z", warning: "" };
  assert.equal(backupTrouble([], now), ""); // not set up yet
  assert.equal(backupTrouble([before, ok], now), "");
  assert.equal(backupTrouble([before], now), "Last night's backup is missing. The newest copy is from Dec 23");
  // GitHub started the night before's job hours late: last night's is still noticed.
  assert.match(backupTrouble([{ ...before, saved_at: "2026-12-23T13:00:00Z" }], now), /missing/);
  assert.equal(backupTrouble([before, { ...ok, restore_tested_at: null }], now), ""); // one bad practice night
  assert.match(backupTrouble([{ ...ok, restore_tested_at: null }], now), /practice restore/);
  assert.equal(backupTrouble([{ ...ok, warning: "Old copies are not being erased." }], now), "Old copies are not being erased.");
  assert.equal(digestLine({ quiet: [], newProblems: 0, newErrors: 1, backup: "Backup missing" }), "Backup missing · 1 app error to look at");
});

test("Monday summary", () => {
  assert.equal(weekOf(new Date("2026-12-21T13:00:00Z")), "2026-12-21"); // Monday morning
  assert.equal(weekOf(new Date("2026-12-27T23:00:00Z")), "2026-12-21"); // Sunday evening in New York
  assert.equal(weekOf(new Date("2026-12-28T03:00:00Z")), "2026-12-21"); // still Sunday night in New York
  assert.ok(!worthSending({ collectedCents: 0, owedCents: 0, waitingCount: 0, waitingCents: 0 }));
  assert.deepEqual(
    weeklyValues("es", "Luis", { collectedCents: 245000, owedCents: 120050, waitingCount: 2, waitingCents: 480000 }, "https://cuadrix.app/report"),
    { "1": "Luis", "2": "$2,450", "3": "$1,201", "4": "2 ($4,800)", "5": "https://cuadrix.app/report" },
  );
  assert.equal(weeklyValues("en", "", { collectedCents: 0, owedCents: 100, waitingCount: 0, waitingCents: 0 }, "x")["4"], "none");
});

// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { jobEmailWords, jobNews, newsKey } from "./job-email-rules.ts";
import { startPassed } from "./schedule.ts";

const now = new Date("2026-12-30T03:07:00Z"); // Dec 29, 10:07 PM in New York
const job = { customer_id: "c1", day: "2026-12-31", start_time: "08:00:00", status: "scheduled", address: "12 Main St" };
const told = newsKey(job);

test("one email when scheduled, never the same one twice", () => {
  assert.equal(jobNews(job, "", now), "scheduled");
  assert.equal(jobNews(job, told, now), null);
  assert.equal(jobNews({ ...job, customer_id: null }, "", now), null);
});

test("moving it tells the customer again; another customer gets their first one", () => {
  assert.equal(jobNews({ ...job, day: "2027-01-02" }, told, now), "moved");
  assert.equal(jobNews({ ...job, start_time: "09:30" }, told, now), "moved");
  assert.equal(jobNews({ ...job, customer_id: "c2" }, told, now), "scheduled");
});

test("nothing about a time already gone, or a job started or done", () => {
  assert.equal(jobNews({ ...job, day: "2026-12-29" }, "", now), null);
  assert.equal(jobNews({ ...job, status: "started" }, "", now), null);
  assert.equal(jobNews({ ...job, status: "done" }, told, now), null);
});

test("canceling is only news to someone who was told, about a day still ahead", () => {
  assert.equal(jobNews({ ...job, status: "canceled" }, told, now), "canceled");
  assert.equal(jobNews({ ...job, status: "canceled" }, "", now), null);
  assert.equal(jobNews({ ...job, status: "canceled" }, "c1|2026-12-29|08:00", now), null);
});

test("the words, in the customer's language", () => {
  const en = jobEmailWords("scheduled", { name: "Jane Test", business: "Ames Handyman", lang: "en", job, toldFor: "" });
  assert.match(en.text, /^Hi Jane, this is Ames Handyman\. Your job is scheduled for December 31, 2026 at 8:00\sAM, at 12 Main St\. If that doesn't work/);
  const link = jobEmailWords("moved", { name: "Jane Test", business: "Ames Handyman", lang: "en", job, toldFor: told, link: "https://x/j/1" });
  assert.match(link.text, /Need to reschedule\? Ask here: https:\/\/x\/j\/1$/);
  const es = jobEmailWords("canceled", { name: "Ana", business: "Ames", lang: "es", job: { ...job, day: "2027-02-01" }, toldFor: told });
  assert.match(es.text, /31 de diciembre de 2026/);
});

test("a start time that already went by, in New York", () => {
  const night = new Date("2026-12-30T03:07:00Z"); // Dec 29, 10:07 PM in New York
  assert.equal(startPassed({ day: "2026-12-29", start_time: "08:00:00" }, night), true);
  assert.equal(startPassed({ day: "2026-12-29", start_time: null }, night), false);
  assert.equal(startPassed({ day: "2026-12-30", start_time: "08:00:00" }, night), false);
  assert.equal(startPassed({ day: "2026-12-28", start_time: null }, night), true);
});

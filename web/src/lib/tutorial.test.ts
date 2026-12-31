import assert from "node:assert/strict";
import { test } from "node:test";
import { chapterHref, nextChapter, onHome, tutorial, type TutorialFacts } from "./tutorial.ts";

const none: TutorialFacts = { customers: 0, estimate: null, invoice: null, paid: false, answered: false, crew: 0, jobs: 0 };
const est = (status: string) => ({ id: "e1", status, total_cents: 100 });

test("chapters check themselves off from what the owner really has", () => {
  assert.deepEqual(tutorial(none, {}).chapters.map((c) => c.state), Array(6).fill("todo"));
  const all = tutorial({ customers: 1, estimate: est("accepted"), invoice: { id: "i1", status: "paid" }, paid: true, answered: true, crew: 1, jobs: 1 }, { done: ["business"] });
  assert.ok(all.chapters.every((c) => c.state === "done"));
  assert.equal(nextChapter(all), null);
  assert.equal(onHome(all), false);
});

test("sending isn't the end: the estimate chapter goes on until it's answered", () => {
  const t = tutorial({ ...none, customers: 1, estimate: est("sent") }, { done: ["business"] });
  assert.equal(nextChapter(t)?.key, "estimate");
  assert.equal(nextChapter(t)?.href, "/estimates/e1?guia=1");
});

test("skipping goes on to the next one, and what's left before it comes after", () => {
  const t = tutorial({ ...none, customers: 1 }, { skipped: ["crew"] });
  assert.equal(nextChapter(t, "crew")?.key, "schedule");
  assert.equal(nextChapter(t, "schedule")?.key, "business");
  assert.equal(t.chapters.find((c) => c.key === "crew")?.state, "skipped");
  assert.ok(onHome(t));
  assert.equal(onHome(tutorial(none, { hidden: true })), false);
  assert.equal(onHome(tutorial(none, { skipped: ["business", "customer", "estimate", "paid", "crew", "schedule"] })), false);
});

test("skipping never opens the same screen again", () => {
  const sent = { ...none, customers: 1, estimate: est("sent") };
  assert.equal(nextChapter(tutorial(sent, { skipped: ["estimate"] }), "estimate")?.key, "crew");
  assert.equal(nextChapter(tutorial(none, { skipped: ["customer"] }), "customer")?.key, "crew");
});

test("every chapter opens somewhere that can be finished", () => {
  assert.equal(chapterHref("estimate", none), "/customers/new?guia=1");
  assert.equal(chapterHref("paid", none), "/customers/new?guia=1");
  const has = { ...none, customers: 1 };
  assert.equal(chapterHref("paid", has), "/estimates/new?guia=1");
  assert.equal(chapterHref("paid", { ...has, estimate: est("sent") }), "/estimates/e1?guia=1");
  assert.equal(chapterHref("paid", { ...has, estimate: est("accepted") }), "/estimates/e1?guia=1");
  assert.equal(chapterHref("paid", { ...has, estimate: est("accepted"), invoice: { id: "i1", status: "open" } }), "/invoices/i1?guia=1");
  assert.equal(chapterHref("schedule", { ...has, estimate: est("accepted") }), "/schedule/new?guia=1");
  assert.equal(chapterHref("schedule", { ...has, estimate: est("accepted"), invoice: { id: "i1", status: "paid" } }), "/schedule/new?estimate=e1&guia=1");
  assert.equal(chapterHref("estimate", { ...has, estimate: est("declined") }), "/estimates/new?guia=1");
});

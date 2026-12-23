// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { callbackText, readCallback } from "./callback-rules.ts";
import { fixFor } from "./fix-rules.ts";
import { sayName, speakable } from "./speakable.ts";

test("a callback needs a number that can be called", () => {
  assert.deepEqual(readCallback("(914) 555-0142", "morning"), { phone: "+19145550142", time: "morning" });
  assert.deepEqual(readCallback("914 555 0142", "at 3"), { phone: "+19145550142", time: "any" });
  for (const bad of ["", "555-0142", "call me", null, 9145550142]) assert.equal(readCallback(bad, "any"), null);
  assert.equal(callbackText("+19145550142", "evening"), "(914) 555-0142, in the evening (their time)");
  assert.equal(callbackText("+19145550142", "any"), "(914) 555-0142, any time");
  assert.equal(callbackText("", "any"), "");
});

test("Cuadrix is said quad-reeks in English, and any text on screen stays as it is", () => {
  assert.equal(speakable("I sent it to the Cuadrix team.", "en"), "I sent it to the Quadreeks team.");
  assert.equal(speakable("CUADRIX's plan", "en"), "Quadreeks's plan");
  // Spanish voices already read it right.
  assert.equal(speakable("El equipo de Cuadrix", "es"), "El equipo de Cuadrix");
  assert.equal(sayName(sayName("Cuadrix", "en"), "en"), "Quadreeks");
});

test("only our own pull request that names the request is shown as its fix", () => {
  const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
  const pr = (over = {}) => ({
    number: 140, title: "Total updates after a price change", html_url: "https://github.com/a/b/pull/140", state: "open", merged_at: null,
    body: `Help request: ${id}\n\n## What was wrong\nThe total was only added up once.\n\n## What changes\nMore`, head: { repo: { full_name: "mames21783/Crew" } }, ...over,
  });
  assert.deepEqual(fixFor(id, [pr()]), { number: 140, title: "Total updates after a price change", url: "https://github.com/a/b/pull/140", state: "ready", cause: "The total was only added up once." });
  assert.equal(fixFor(id, [pr({ merged_at: "2026-12-23T00:00:00Z", state: "closed" })])?.state, "live");
  assert.equal(fixFor(id, [pr({ state: "closed" })]), null);
  assert.equal(fixFor(id, [pr({ head: { repo: { full_name: "someone/Crew" } } })]), null);
  assert.equal(fixFor("11111111-d9cb-469f-a165-70867728950e", [pr()]), null);
});

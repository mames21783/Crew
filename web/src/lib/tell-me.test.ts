import { test } from "node:test";
import assert from "node:assert/strict";
import { TELL_ME, jobChoices } from "../config/tell-me.ts";
import { TRADES } from "../config/trades.ts";

test("every trade has a short list in both languages", () => {
  for (const k of TRADES) {
    const { es, en } = TELL_ME[k];
    assert.equal(es.length, en.length, k);
    assert.ok(en.length >= 4 && en.length <= 5, k);
    assert.ok([...es, ...en].every((s) => s && s.length <= 32), k);
  }
});

test("a handyman also gets common jobs; a painter only gets painting", () => {
  assert.deepEqual(jobChoices(["painting"]), ["painting"]);
  assert.equal(jobChoices(["handyman"])[0], "handyman");
  assert.ok(jobChoices(["handyman", "painting"]).filter((k) => k === "painting").length === 1);
  assert.deepEqual(jobChoices([]), ["other"]);
});

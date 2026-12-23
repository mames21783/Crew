import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { dict } from "./dictionary.ts";
import { firstSteps, lessonText } from "./lessons.ts";
import { LESSONS } from "../config/lessons.ts";

test("every lesson step has its words and its picture in both languages", () => {
  for (const [key, lesson] of Object.entries(LESSONS)) {
    assert.ok(existsSync(`src/app/(owner)${lesson.go}/page.tsx`), `${key}: ${lesson.go}`);
    for (const step of lesson.steps) {
      for (const lang of ["es", "en"] as const) {
        const text = lessonText(step.text[lang], dict[lang]);
        assert.ok(text && !/[{}]/.test(text), text);
        assert.ok(existsSync(`public/guide/${step.pic}-${lang}.webp`), `${step.pic}-${lang}.webp`);
      }
    }
  }
});

test("first steps check themselves off and then go away", () => {
  const fresh = { agreement: "sign", customer: false, estimate: false, sent: false } as const;
  assert.deepEqual(firstSteps(fresh)?.map((s) => [s.key, s.done]), [["agreement", false], ["customer", false], ["estimate", false], ["send", false]]);
  assert.deepEqual(firstSteps({ ...fresh, agreement: "none", customer: true })?.map((s) => s.done), [true, false, false]);
  assert.equal(firstSteps({ ...fresh, customer: true, estimate: true, sent: true }), null);
});

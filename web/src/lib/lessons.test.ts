import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { dict } from "./dictionary.ts";
import { lessonText } from "./lessons.ts";
import { LESSONS, LESSON_GROUPS, LESSON_KEYS } from "../config/lessons.ts";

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

test("every lesson is in the Help list once", () => {
  assert.deepEqual(LESSON_GROUPS.flatMap((g) => g.keys).sort(), [...LESSON_KEYS].sort());
});

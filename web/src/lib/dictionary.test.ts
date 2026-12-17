// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { dict } from "./dictionary.ts";

// The words go to browser components (like the tab bar) on every page.
// A function in here makes every page fail to load, so only plain data is allowed.
test("the dictionary holds only text and plain objects, no functions", () => {
  const bad: string[] = [];
  const walk = (value: unknown, path: string) => {
    if (typeof value === "function") bad.push(path);
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) walk(v, `${path}.${k}`);
  };
  walk(dict, "dict");
  assert.deepEqual(bad, []);
});

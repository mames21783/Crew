import assert from "node:assert/strict";
import { test } from "node:test";
import { sentences } from "./sentences.ts";
import { spokenSteps, stepsOf, tidySteps } from "./steps.ts";

test("an answer with steps has one per line, numbered", () => {
  assert.equal(tidySteps("1) Tap Settings\n\n2) Tap \"Prices\".\n- Save"), "1. Tap Settings.\n2. Tap \"Prices\".\n3. Save.");
  assert.equal(tidySteps("To change a price:\n1. Tap Settings.\nIt is the gear.\n2. Save."), "1. To change a price: Tap Settings. It is the gear.\n2. Save.");
  assert.equal(tidySteps("1. Tap Settings."), "Tap Settings.");
  assert.equal(tidySteps("Only new estimates change."), "Only new estimates change.");
  assert.equal(tidySteps("It costs $29.\n2 people can use it."), "It costs $29.\n2 people can use it.");
});

test("steps are told apart from plain text", () => {
  assert.deepEqual(stepsOf("1. Tap Settings.\n2. Save."), ["Tap Settings.", "Save."]);
  assert.deepEqual(stepsOf("Tap Settings. Then save."), []);
  assert.deepEqual(stepsOf("We fixed it.\n1. Close the app.\n2. Open it."), []);
});

test("steps are said as steps, and the first is heard on its own", () => {
  assert.deepEqual(sentences(spokenSteps("1. Toca Ajustes.\n2. Guarda.", "es")), ["Paso 1: Toca Ajustes.", "Paso 2: Guarda."]);
  assert.equal(spokenSteps("Tap Settings.", "en"), "Tap Settings.");
});

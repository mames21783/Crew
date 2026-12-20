// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { builtInName, ownerLine, ownerWords, readTexts } from "./texts.ts";

test("built-in names switch language both ways", () => {
  assert.equal(builtInName("Panel de cerca de madera", "en"), "Wood fence panel");
  assert.equal(builtInName("wood fence panel", "es"), "Panel de cerca de madera");
  assert.equal(builtInName("Algo que escribió el dueño", "en"), null);
  assert.equal(
    builtInName("Depósito para empezar el trabajo (total del trabajo: $1,200.00)", "en"),
    "Deposit to start the job (job total: $1,200.00)",
  );
});

test("the owner reads lines in the app's language", () => {
  const texts = readTexts({ en: { title: "Fence", message: "Thanks", lines: ["", "Haul away old fence"] } });
  const calc = { position: 0, description: "Panel de cerca de madera", description_customer: "" };
  const own = { position: 1, description: "Quitar la cerca vieja", description_customer: "" };
  const typed = { position: 2, description: "Limpieza", description_customer: "Cleanup" };
  assert.equal(ownerLine(calc, texts, "en", "es"), "Wood fence panel");
  assert.equal(ownerLine(own, texts, "en", "es"), "Haul away old fence");
  // No saved English: an English customer's copy is English.
  assert.equal(ownerLine(typed, {}, "en", "en"), "Cleanup");
  assert.equal(ownerLine(typed, {}, "es", "en"), "Limpieza");
  assert.deepEqual(ownerWords({ title: "Cerca", message: "Gracias" }, texts, "en"), { title: "Fence", message: "Thanks" });
  assert.deepEqual(ownerWords({ title: "Cerca", message: "Gracias" }, texts, "es"), { title: "Cerca", message: "Gracias" });
});

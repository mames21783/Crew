// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { builtInName, jobTitle, ownerLine, ownerWords, readTexts, withoutLines } from "./texts.ts";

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

test("a deposit's line is never swapped for the estimate's first line", () => {
  const texts = readTexts({
    es: { title: "Cerca", message: "", lines: ["Panel de aluminio ornamental"] },
    en: { title: "200 ft Aluminum Fence", message: "", lines: ["Ornamental aluminum panel"] },
  });
  const deposit = { position: 0, description: "Depósito para empezar el trabajo (total del trabajo: $12,454.61)", description_customer: "" };
  assert.equal(ownerLine(deposit, withoutLines(texts), "en", "es"), "Deposit to start the job (job total: $12,454.61)");
  assert.equal(ownerLine(deposit, withoutLines(texts), "es", "es"), deposit.description);
  assert.equal(ownerWords({ title: "Cerca" }, withoutLines(texts), "en").title, "200 ft Aluminum Fence");
});

test("a job's title follows the app's language unless the owner changed it", () => {
  const texts = readTexts({ es: { title: "Cerca de aluminio", message: "", lines: [] }, en: { title: "Aluminum fence", message: "", lines: [] } });
  assert.equal(jobTitle("Cerca de aluminio", texts, "en"), "Aluminum fence");
  assert.equal(jobTitle("aluminum fence ", texts, "es"), "Cerca de aluminio");
  assert.equal(jobTitle("Cerca de Heidi", texts, "en"), "Cerca de Heidi");
  assert.equal(jobTitle("Cerca de aluminio", {}, "en"), "Cerca de aluminio");
});

test("a signed change order on an invoice reads in the owner's language", () => {
  const line = { position: 1001, description: "Orden de cambio 2 · Presupuesto #14", description_customer: "" };
  assert.equal(ownerLine(line, {}, "en", "es"), "Change order 2 · Estimate #14");
  assert.equal(ownerLine(line, {}, "es", "es"), "Orden de cambio 2 · Presupuesto #14");
});

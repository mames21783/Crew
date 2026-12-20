// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkPrices, median, typicalCents, usualPrices } from "./price-check.ts";

test("typical prices come from Cuadrix's own items, in either language", () => {
  assert.equal(typicalCents("Pintura (galón)"), 5000);
  assert.equal(typicalCents("  paint (GALLON) "), 5000);
  assert.equal(typicalCents("Something I wrote"), null);
});

test("usual price needs 3 past lines; median", () => {
  assert.equal(median([5, 1, 3]), 3);
  assert.equal(median([1, 2, 3, 4]), 3);
  const u = usualPrices([
    { description: "Pintar cerca", unit_price_cents: 80000 }, { description: "pintar  cerca", unit_price_cents: 90000 },
    { description: "Pintar cerca", unit_price_cents: 100000 }, { description: "Otra cosa", unit_price_cents: 5000 },
  ]);
  assert.deepEqual([...u], [["pintar cerca", 90000]]);
});

test("flags: under typical, under usual, zero, and winning too often", () => {
  const usual = new Map([["pintar cerca", 90000]]);
  const lines = [
    { description: "Pintura (galón)", kind: "material", quantity: 6, unit_price_cents: 3500 }, // 30% under $50
    { description: "Pintura (galón)", kind: "material", quantity: 1, unit_price_cents: 4500 }, // 10% under: fine
    { description: "Pintar cerca", kind: "labor", quantity: 1, unit_price_cents: 70000 }, // 22% under usual
    { description: "Mover muebles", kind: "labor", quantity: 1, unit_price_cents: 0 },
    { description: "Mi propia línea", kind: "labor", quantity: 1, unit_price_cents: 100 },
  ];
  const flags = checkPrices(lines, usual, { won: 9, decided: 10 });
  assert.deepEqual(flags.map((f) => f.kind), ["below_typical", "below_usual", "zero", "wins_too_often"]);
  assert.equal(flags[0].kind === "below_typical" && flags[0].pct, 30);
  assert.equal(flags[1].kind === "below_usual" && flags[1].pct, 22);
  assert.deepEqual(checkPrices([], new Map(), { won: 7, decided: 7 }), []); // too few to tell
  assert.deepEqual(checkPrices([], new Map(), { won: 6, decided: 10 }), []);
});

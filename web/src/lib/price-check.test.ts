// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { areaForZip, checkPrices, median, typicalCents, usualPrices } from "./price-check.ts";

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

test("a flag says which line it is, so repeated names change the right one", () => {
  const line = { description: "Pintura (galón)", kind: "material", quantity: 1 };
  const flags = checkPrices([{ ...line, position: 0, unit_price_cents: 5000 }, { ...line, position: 1, unit_price_cents: 3000 }], new Map(), { won: 0, decided: 0 });
  assert.equal(flags.length, 1);
  assert.equal(flags[0].kind === "below_typical" && flags[0].position, 1);
});

test("ZIP code areas: metro, rural, state fallback, unknown", () => {
  const westchester = areaForZip("10573");
  assert.match(westchester!.name, /New York-Newark/);
  assert.ok(westchester!.build > 1.1 && westchester!.service > 1.1);
  const houston = areaForZip("77002");
  assert.match(houston!.name, /Houston/);
  assert.ok(houston!.build < 1);
  assert.equal(areaForZip("00012", "TX")!.name, "TX");
  assert.equal(areaForZip("abc"), null);
  assert.equal(areaForZip(null), null);
});

test("local prices: labor follows local pay, materials stay national", () => {
  const ny = { name: "NY metro", build: 1.25, service: 1.2 };
  assert.equal(typicalCents("Pintura (galón)", ny), 5000); // material: national
  assert.equal(typicalCents("Cleaning (per labor hour)", ny), 4800); // $40 x 1.2
  assert.equal(typicalCents("Deck build (per sq ft)", ny), 2500); // $20 x 1.25
  const lines = [{ description: "Deck build (per sq ft)", kind: "labor", quantity: 100, unit_price_cents: 1900 }];
  assert.deepEqual(checkPrices(lines, new Map(), { won: 0, decided: 0 }), []); // 5% under the US price: fine
  const flags = checkPrices(lines, new Map(), { won: 0, decided: 0 }, ny); // 24% under the local price
  assert.equal(flags[0].kind === "below_typical" && flags[0].typical, 2500);
  assert.equal(flags[0].kind === "below_typical" && flags[0].local, true);
});

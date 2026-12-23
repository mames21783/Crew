import { test } from "node:test";
import assert from "node:assert/strict";
import { asWholeLine, lineMath, unitOf } from "./line-units.ts";
import { draftToRows, type Draft } from "./packs/draft.ts";

const line = (description: string, quantity: string, price: string, description_customer = "") => ({ description, description_customer, quantity, price });

test("the unit is read from the line's text", () => {
  assert.equal(unitOf("Painting labor (per sq ft)"), "sq ft");
  assert.equal(unitOf("Pintura (por pie²)"), "pie²");
  assert.equal(unitOf("Trim (40 linear ft per room)"), "");
});

test("one price for the whole line keeps the size and the total", () => {
  assert.deepEqual(asWholeLine(line("Paint ceiling (per sq ft)", "200", "1.50", "Pintar techo (por pie²)")),
    line("Paint ceiling (200 sq ft)", "1", "300.00", "Pintar techo (200 pies²)"));
  assert.deepEqual(asWholeLine(line("Paint trim", "2", "")), line("Paint trim (×2)", "1", ""));
});

test("the math is spelled out", () => {
  assert.equal(lineMath(line("Paint ceiling (per sq ft)", "200", "1.5"), "en"), "200 sq ft × $1.50");
  assert.equal(lineMath(line("Paint ceiling", "1", "300"), "en"), "");
  assert.equal(lineMath(line("Paint ceiling (per sq ft)", "200", ""), "en"), "");
});

test("Michael's ceiling: a size with no price never multiplies what the owner types", () => {
  const d: Draft = {
    title: "t", calculators: [], assumptions: [], question: "", message: "",
    extra_lines: [
      { kind: "labor", es: "Pintar techo", en: "Paint ceiling", quantity: 200, per: "sq_ft", unit_price_dollars: null },
      { kind: "labor", es: "Pintar molduras", en: "Paint trim", quantity: 2, per: "room", unit_price_dollars: 125 },
      { kind: "labor", es: "Poner puerta", en: "Hang door", quantity: 3, per: "each", unit_price_dollars: null },
      { kind: "labor", es: "Mover muebles", en: "Move furniture", quantity: 2, per: "job", unit_price_dollars: 150 },
    ],
  };
  const r = draftToRows(d, "es", {}, {}, "trim 125 a room, furniture 150", [], "en");
  assert.deepEqual(r.rows.map((x) => [x.description, x.description_customer, x.quantity, x.price]), [
    ["Paint ceiling (200 sq ft)", "Pintar techo (200 pies²)", "1", ""],
    ["Paint trim (per room)", "Pintar molduras (por cuarto)", "2", "125.00"],
    ["Hang door", "Poner puerta", "3", ""],
    ["Move furniture", "Mover muebles", "1", "150.00"],
  ]);
});

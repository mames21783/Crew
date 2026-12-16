import { test } from "node:test";
import assert from "node:assert/strict";
import { fromSameCalculator, placeRows, repeatedLines, type PlacedRow } from "./estimate-rows.ts";

const row = (description: string, more: Partial<PlacedRow> = {}): PlacedRow => ({
  description, description_customer: "", price: "1.00", ...more,
});

test("a second run of the same calculator replaces the first, in place", () => {
  const first = [row("Quitar piso", { pack: "flooring" }), row("Madera", { pack: "flooring" })];
  const all = [row("Visita"), ...first, row("Limpieza")];
  const second = [row("Quitar piso", { pack: "flooring" }), row("Madera", { pack: "flooring" }), row("Zoclo", { pack: "flooring" })];
  const out = placeRows(all, second, fromSameCalculator(new Set(["flooring"]), new Set()));
  assert.deepEqual(out.map((r) => r.description), ["Visita", "Quitar piso", "Madera", "Zoclo", "Limpieza"]);
});

test("saved lines with no calculator mark are matched by material name", () => {
  const all = [row("Quitar piso"), row("Madera"), row("Algo más")];
  const out = placeRows(all, [row("Madera", { pack: "flooring" })], fromSameCalculator(new Set(["flooring"]), new Set(["Madera", "Quitar piso"])));
  assert.deepEqual(out.map((r) => r.description), ["Madera", "Algo más"]);
});

test("other calculators' lines stay, and empty rows go", () => {
  const all = [row("", { price: "" }), row("Pintura", { pack: "painting" })];
  const out = placeRows(all, [row("Madera", { pack: "flooring" })], fromSameCalculator(new Set(["flooring"]), new Set(["Madera"])));
  assert.deepEqual(out.map((r) => r.description), ["Pintura", "Madera"]);
});

test("repeated lines: only exact repeats after the first copy", () => {
  const line = (description: string, quantity: string, price: string, description_customer = "") =>
    ({ description, description_customer, quantity, price });
  const rows = [
    line("Quitar piso", "2000", "1.50", "Old floor removal"),
    line("Madera", "110", "120.00"),
    line("Quitar piso", "2000", "1.5", "Old floor removal"),
    line("Madera", "100", "120.00"), // different quantity: not a repeat
    line("", "1", ""),
    line("", "1", ""),
    line("madera ", "110", "$120"),
  ];
  assert.deepEqual(repeatedLines(rows), [2, 6]);
});

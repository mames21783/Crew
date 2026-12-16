import { test } from "node:test";
import assert from "node:assert/strict";
import { fromSameCalculator, placeRows, type PlacedRow } from "./estimate-rows.ts";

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

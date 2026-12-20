// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { shoppingLines, shoppingText } from "./shopping.ts";

const item = (kind: string, quantity: number, es: string, en: string, unit_price_cents = 1000) => ({ kind, quantity, unit_price_cents, es, en });

test("materials only, duplicates added together, order kept", () => {
  const lines = shoppingLines([
    item("material", 6, "Pintura (galón)", "Paint (gallon)", 5000),
    item("labor", 400, "Mano de obra", "Labor"),
    item("material", 2, "Cinta de pintor (rollo)", "Painter's tape (roll)", 700),
    item("material", 1.5, "Pintura (galón)", "Paint  (Gallon)", 5000),
    item("material", 0, "Lona", "Drop cloth"),
  ]);
  assert.deepEqual(lines.map((l) => [l.en, l.quantity, l.cents]), [["Paint (gallon)", 7.5, 37500], ["Painter's tape (roll)", 2, 1400]]);
});

test("text for the store in either language, address only when asked", () => {
  const lines = shoppingLines([item("material", 6, "Pintura (galón)", "Paint (gallon)"), item("material", 1, "Lona protectora", "Drop cloth")]);
  const en = shoppingText(lines, "en", { business: "Rivera Painting", job: "Living room", address: "12 Main St, White Plains" });
  assert.equal(en, "Materials list from Rivera Painting\nJob: Living room\n\n• 6 × Paint (gallon)\n• 1 × Drop cloth\nDeliver to: 12 Main St, White Plains");
  const es = shoppingText(lines, "es", { business: "Rivera Painting", job: "" });
  assert.equal(es, "Lista de materiales de Rivera Painting\n\n• 6 × Pintura (galón)\n• 1 × Lona protectora");
});

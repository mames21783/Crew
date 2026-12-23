import { test } from "node:test";
import assert from "node:assert/strict";
import { customLabel, customLine, findCustom, readCustomItems } from "./custom-items.ts";
import { draftToRows } from "./packs/draft.ts";

test("bad saved items are dropped, good ones cleaned", () => {
  const items = readCustomItems([
    { id: "a1", pack: "painting", name: "  Trim   paint ", unit: "gallon", kind: "material", cents: 6500 },
    { id: "a1", pack: "painting", name: "Copy", cents: 1 },
    { id: "b2", name: "", cents: 100 },
    { id: "c3", name: "No price" },
    { id: "d4", name: "Odd kind", kind: "weird", cents: 12.4 },
    "junk",
  ]);
  assert.equal(items.length, 2);
  assert.equal(items[0].name, "Trim paint");
  assert.equal(customLabel(items[0]), "Trim paint (gallon)");
  assert.equal(items[1].kind, "material");
  assert.equal(items[1].cents, 12);
  assert.deepEqual(readCustomItems(null), []);
});

test("an own item becomes a calculator line with the owner's price", () => {
  const [item] = readCustomItems([{ id: "x", pack: "painting", name: "Caulk", unit: "tube", cents: 899 }]);
  const line = customLine(item, 3);
  assert.equal(line?.unit_price_cents, 899);
  assert.equal(findCustom(line!.key, [item])?.name, "Caulk");
  assert.equal(customLine(item, 0), null);
  assert.equal(findCustom("paint_gallon", [item]), undefined);
});

test("the voice draft uses own items by id, with the owner's price", () => {
  const items = readCustomItems([{ id: "x", pack: "painting", name: "Caulk", unit: "tube", kind: "material", cents: 899 }]);
  const r = draftToRows(
    { title: "t", calculators: [], extra_lines: [], custom_items: [{ id: "x", quantity: 4 }, { id: "nope", quantity: 1 }], assumptions: [], question: "", message: "" },
    "en", {}, {}, "4 tubes of caulk", items,
  );
  assert.equal(r.rows.length, 1);
  assert.equal(r.rows[0].description, "Caulk (tube)");
  assert.equal(r.rows[0].quantity, "4");
  assert.equal(r.rows[0].price, "8.99");
});

// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { draftToRows, packCatalog, type Draft } from "./draft.ts";

const base: Draft = { title: "Cerca de madera", calculators: [], extra_lines: [], assumptions: [], question: "", message: "" };

test("a fence draft runs the fence calculator with the owner's prices", () => {
  const r = draftToRows(
    { ...base, calculators: [{ pack: "fencing", values: [{ field: "linear_feet", value: "200" }, { field: "gates", value: "2" }] }] },
    "en",
    { fence_panel_wood: 7000 },
    {},
  );
  const panel = r.rows.find((x) => x.description === "Panel de cerca de madera")!;
  assert.equal(panel.quantity, "26");
  assert.equal(panel.price, "70.00");
  assert.equal(panel.description_customer, "Wood fence panel");
  assert.equal(r.summaries.length, 1);
  assert.match(r.summaries[0], /^Cerca: /);
});

test("bad packs, fields and values are ignored", () => {
  const r = draftToRows(
    {
      ...base,
      calculators: [
        { pack: "nope", values: [{ field: "x", value: "1" }] },
        { pack: "fencing", values: [{ field: "linear_feet", value: "abc" }, { field: "material", value: "steel" }, { field: "bogus", value: "3" }] },
      ],
    },
    "es", {}, {},
  );
  // The fence has no size, so it stays as one line for the owner to price.
  assert.deepEqual(r.rows.map((x) => [x.description, x.price]), [["Cerca", ""]]);
});

test("choices and checks are read; Spanish customers get no English text", () => {
  const r = draftToRows(
    { ...base, calculators: [{ pack: "fencing", values: [{ field: "linear_feet", value: "100" }, { field: "material", value: "vinyl" }, { field: "remove_old", value: "sí" }] }] },
    "es", {}, {},
  );
  assert.ok(r.rows.some((x) => x.description === "Panel de cerca de vinil"));
  assert.ok(r.rows.some((x) => x.description.startsWith("Quitar y llevarse la cerca vieja")));
  assert.ok(r.rows.every((x) => x.description_customer === ""));
});

test("extra lines keep a price only when the owner said one", () => {
  const r = draftToRows(
    {
      ...base,
      extra_lines: [
        { kind: "labor", es: "Limpieza final", en: "Final cleanup", quantity: 1, unit_price_dollars: 150 },
        { kind: "other", es: "Permiso", en: "Permit", quantity: 0, unit_price_dollars: null },
        { kind: "labor", es: "  ", en: "x", quantity: 1, unit_price_dollars: 5 },
      ],
      assumptions: ["Una mano de primer.", "¿Cuántas puertas?", ""],
      question: "¿Cuántos pies?",
    },
    "en", {}, {},
  );
  assert.equal(r.rows.length, 2);
  assert.equal(r.rows[0].price, "150.00");
  assert.equal(r.rows[1].price, "");
  assert.equal(r.rows[1].quantity, "1");
  assert.equal(r.rows[1].description_customer, "Permit");
  assert.deepEqual(r.assumptions, ["Una mano de primer."], "a question never hides among the assumptions");
  assert.equal(r.question, "¿Cuántos pies?");
});

test("the catalog lists every calculator", () => {
  const c = packCatalog();
  assert.match(c, /pack "fencing"/);
  assert.match(c, /pack "handyman"/);
});

test("a price is kept only when the owner said that number", () => {
  const d: Draft = {
    ...base,
    extra_lines: [
      { kind: "labor", es: "Llevarse la basura", en: "Haul away", quantity: 1, unit_price_dollars: 300 },
      { kind: "labor", es: "Limpieza", en: "Cleanup", quantity: 1, unit_price_dollars: 150 },
      { kind: "labor", es: "Permiso", en: "Permit", quantity: 1, unit_price_dollars: 1200 },
    ],
  };
  const r = draftToRows(d, "en", {}, {}, "limpieza final por $150, y el permiso cuesta 1,200 dólares");
  assert.deepEqual(r.rows.map((x) => x.price), ["", "150.00", "1200.00"]);
});

test("in English mode, built-in names show in English and a Spanish customer still gets Spanish", () => {
  const d: Draft = {
    ...base,
    calculators: [{ pack: "fencing", values: [{ field: "linear_feet", value: "200" }] }],
    extra_lines: [{ kind: "labor", es: "Preparación de superficies", en: "Surface prep", quantity: 1, unit_price_dollars: null }],
  };
  const es = draftToRows(d, "es", {}, {}, undefined, [], "en");
  const panel = es.rows.find((x) => x.description === "Wood fence panel")!;
  assert.equal(panel.description_customer, "Panel de cerca de madera");
  const prep = es.rows.find((x) => x.description === "Surface prep")!;
  assert.equal(prep.description_customer, "Preparación de superficies");
  assert.match(es.summaries[0], /^Fence: /);

  const en = draftToRows(d, "en", {}, {}, undefined, [], "en");
  assert.equal(en.rows.find((x) => x.description === "Surface prep")!.description_customer, "Surface prep");
});

test("two bedrooms, walls and ceiling: everything is priced and nothing is asked", () => {
  const painting = (values: [string, string][], extra = {}) => draftToRows(
    { ...base, calculators: [{ pack: "painting", values: values.map(([field, value]) => ({ field, value })), ...extra }] },
    "en", {}, {}, undefined, [], "en",
  );
  const room: [string, string][] = [["wall_sqft", "400"], ["rooms", "2"], ["ceiling", "true"], ["coats", "2"]];
  const labor = (r: ReturnType<typeof painting>) => r.rows.find((x) => x.description === "Painting labor (per sq ft)")!.quantity;

  const told = painting([...room, ["ceiling_sqft", "100"]]);
  assert.equal(labor(told), "1000");
  assert.deepEqual(told.assumptions, []);
  assert.ok(told.rows.every((x) => x.price));

  // Ceiling size not said: worked out from the walls, and the owner is told.
  const guessed = painting(room);
  assert.equal(labor(guessed), "1112");
  assert.match(guessed.assumptions[0], /about 156 sq ft per room/);

  const theirPaint = painting([...room, ["customer_paint", "true"]]);
  assert.ok(!theirPaint.rows.some((x) => x.description === "Paint (gallon)"));
  assert.ok(theirPaint.rows.some((x) => x.kind === "material"), "tape and drop cloths stay");
  assert.ok(painting(room, { labor_only: true }).rows.every((x) => x.kind === "labor"));
});

test("an estimate asks one question at most, ever", () => {
  const d: Draft = { ...base, question: "How long is the fence?" };
  assert.equal(draftToRows(d, "en", {}, {}, "fence", [], "en").question, "How long is the fence?");
  assert.equal(draftToRows(d, "en", {}, {}, "fence", [], "en", true).question, "");
});

// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { draftToRows, packCatalog, type Draft } from "./draft.ts";
import { PACKS, runPack } from "./index.ts";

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

test("Michael's big job: nothing with a missing size is priced, and all of it is asked for once", () => {
  const d: Draft = {
    ...base,
    calculators: [
      { pack: "windows_doors", values: [{ field: "window", value: "20" }], en: "Replace windows", es: "Cambiar ventanas" },
      { pack: "painting", values: [{ field: "wall_sqft", value: "500" }], en: "Paint garage siding", es: "Pintar el garaje" },
      { pack: "painting", values: [], en: "Paint the house exterior", es: "Pintar la casa", missing: "the size of the house exterior" },
      { pack: "fencing", values: [{ field: "material", value: "aluminum" }, { field: "gates", value: "1" }], en: "Install aluminum fence", es: "Poner cerca", missing: "the length of the fence" },
    ],
    extra_lines: [{ kind: "labor", es: "Pintar escaleras y deck", en: "Paint stairs and deck", quantity: 1, per: "sq_ft", missing: "the size of the stairs and deck.", unit_price_dollars: null }],
  };
  const r = draftToRows(d, "en", {}, {}, "20 windows, 500", [], "en");
  assert.equal(r.question, "I just need: the size of the house exterior, the length of the fence and the size of the stairs and deck.");
  assert.deepEqual(r.rows.filter((x) => !x.price).map((x) => [x.description, x.quantity]), [["Paint the house exterior", "1"], ["Install aluminum fence", "1"], ["Paint stairs and deck", "1"]]);
  assert.ok(!r.rows.some((x) => /concrete|post|gate/i.test(x.description)));
  assert.equal(r.summaries.length, 2);
  assert.match(r.summaries[1], /^Paint garage siding: 500 sq ft/);
  assert.equal(draftToRows(d, "en", {}, {}, "", [], "en", true).question, "");
});

test("no size, no price: every calculator", () => {
  for (const p of PACKS.filter((x) => x.sizes)) {
    // Everything filled in except the sizes.
    const sizes = new Set(p.sizes!.flat());
    const values = p.fields.filter((f) => !sizes.has(f.id) && f.type !== "choice").map((f) => ({ field: f.id, value: f.type === "check" ? "true" : "2" }));
    const r = draftToRows({ ...base, calculators: [{ pack: p.id, values }] }, "en", {}, {}, undefined, [], "en");
    assert.ok(r.question, `${p.id} asks for the size`);
    assert.equal(r.rows[0].price, "", p.id);
    if (!p.extrasStandAlone) assert.equal(r.rows.length, 1, p.id);
  }
  // A room with its length but not its width isn't priced as half a room.
  const half = draftToRows({ ...base, calculators: [{ pack: "painting", values: [{ field: "length", value: "12" }] }] }, "en", {}, {});
  assert.deepEqual(half.rows.map((x) => x.price), [""]);
});

test("calculators that don't list their sizes price nothing without them", () => {
  for (const p of PACKS.filter((x) => !x.sizes)) {
    const sizes = p.fields.filter((f) => f.type === "number" && f.value === null);
    if (!sizes.length) continue;
    const values = Object.fromEntries(p.fields.filter((f) => !sizes.includes(f) && f.type !== "choice").map((f) => [f.id, f.type === "check" ? true : f.value || 2]));
    assert.deepEqual(runPack(p, values).lines, [], p.id);
  }
});

test("just a gate, or two areas with the same calculator", () => {
  const gate = draftToRows({ ...base, calculators: [{ pack: "fencing", extras_only: true, values: [{ field: "gates", value: "1" }] }] }, "en", {}, {}, undefined, [], "en");
  assert.equal(gate.question, "");
  assert.ok(gate.rows.length > 1 && gate.rows.every((x) => x.price));
  assert.match(gate.summaries[0], /gates only/);
  const area = (en: string, sqft: string) => ({ pack: "painting", en, es: en, values: [{ field: "wall_sqft", value: sqft }] });
  const two = draftToRows({ ...base, calculators: [area("Garage", "500"), area("House", "2000"), area("House", "2000")] }, "en", {}, {}, undefined, [], "en");
  const labor = two.rows.filter((x) => x.description === "Painting labor (per sq ft)");
  assert.deepEqual(labor.map((x) => x.quantity), ["2500"]);
  assert.equal(two.summaries.length, 2);
});

// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { PACKS, MATERIALS, getPack, runPack, materialPrice, ruleValue } from "./index.ts";

const qty = (r: { lines: { key: string; quantity: number }[] }, key: string) =>
  r.lines.filter((l) => l.key === key).reduce((n, l) => n + l.quantity, 0);
const fence = getPack("fencing")!;
const paint = getPack("painting")!;

test("every pack is well formed", () => {
  const keys = PACKS.flatMap((p) => Object.keys(p.materials));
  assert.equal(new Set(keys).size, keys.length, "material keys are unique across packs");
  const ruleKeys = PACKS.flatMap((p) => Object.keys(p.settings));
  assert.equal(new Set(ruleKeys).size, ruleKeys.length, "rule keys are unique across packs");
  for (const p of PACKS) {
    assert.ok(p.es && p.en && p.fields.length > 0, p.id);
    for (const m of Object.values(p.materials)) assert.ok(m.es && m.en && m.cents >= 0, `${p.id} material`);
    // Empty input gives an empty list, never an error.
    assert.deepEqual(runPack(p, {}).lines, [], `${p.id} with no measurements`);
  }
});

test("Michael's fence: 200 ft, 8 ft panels, two 4 ft gates", () => {
  const r = runPack(fence, { linear_feet: 200, gates: 2 });
  assert.equal(r.numbers.gateFeet, 8);
  assert.equal(r.numbers.fenceFeet, 192);
  assert.equal(r.numbers.panels, 24);
  assert.equal(r.numbers.extraPanels, 2);
  assert.equal(r.numbers.posts, 27);
  assert.equal(r.numbers.gatePosts, 4);
  assert.equal(r.numbers.linePosts, 23);
  assert.equal(r.numbers.concreteBags, 58);
  assert.equal(qty(r, "fence_panel_wood"), 26);
  assert.equal(qty(r, "fence_gate"), 2);
  assert.equal(qty(r, "fence_bracket"), 96);
  assert.equal(qty(r, "fence_screws_box"), 3);
  assert.equal(qty(r, "fence_labor_ft"), 200);
  assert.equal(r.summary.es, "26 paneles, 27 postes, 58 bolsas de concreto");
});

test("fence: vinyl, partial panel, two runs, a driveway gate, removal", () => {
  const r = runPack(fence, { linear_feet: "60", panel_width: "6", material: "vinyl", wide_gates: 1, runs: 2, remove_old: true });
  assert.equal(r.numbers.fenceFeet, 50);
  assert.equal(r.numbers.panels, 9);
  assert.equal(r.numbers.posts, 12); // 9 panels + 1 gate + 2 runs
  assert.equal(qty(r, "fence_post_vinyl"), 10);
  assert.equal(qty(r, "fence_removal_ft"), 60);
});

test("paint: 12x14 room, 8 ft walls, 1 door, 2 windows, ceiling and primer", () => {
  const r = runPack(paint, { length: 12, width: 14, windows: 2, ceiling: true, primer: true });
  assert.equal(r.numbers.wallArea, 365);
  assert.equal(r.numbers.ceilingArea, 168);
  assert.equal(r.numbers.gallons, 4);
  assert.equal(r.numbers.primerGallons, 2);
});

test("paint: wall area typed directly, 3 rooms", () => {
  const r = runPack(paint, { wall_sqft: 300, rooms: 3 });
  assert.equal(r.numbers.paintArea, 900);
  assert.equal(r.numbers.gallons, 6);
  assert.equal(qty(r, "paint_drop_cloth"), 3);
});

test("owner prices and rules override the defaults", () => {
  const r = runPack(fence, { linear_feet: 200, gates: 2 }, { fence_bags_per_post: 1 }, { fence_concrete_bag: 900 });
  assert.equal(r.numbers.concreteBags, 35);
  assert.equal(r.lines.find((l) => l.key === "fence_concrete_bag")!.unit_price_cents, 900);
  assert.equal(ruleValue(fence, "fence_bags_per_gate_post", {}), 3);
  assert.equal(materialPrice("fence_gate", {}), MATERIALS.fence_gate.cents);
});

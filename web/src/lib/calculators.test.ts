// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { fenceTakeoff, paintTakeoff, resolveSettings, priceOf, SETTING_DEFAULTS, MATERIALS } from "./calculators.ts";

const settings = resolveSettings({});
const qty = (r: { lines: { key: string; quantity: number }[] }, key: string) =>
  r.lines.find((l) => l.key === key)?.quantity ?? 0;

test("Michael's fence: 200 ft, 8 ft panels, two 4 ft gates", () => {
  const r = fenceTakeoff(
    { linearFeet: 200, panelWidth: 8, material: "wood", gates: [{ width: 4, count: 2 }], runs: 1, removeOld: false },
    settings,
  );
  assert.equal(r.gateFeet, 8);
  assert.equal(r.fenceFeet, 192);
  assert.equal(r.panels, 24);
  assert.equal(r.extraPanels, 2); // 5% of 24, rounded up
  assert.equal(r.posts, 27); // 24 panels + 2 gates = 26 openings, + 1
  assert.equal(r.gatePosts, 4);
  assert.equal(r.linePosts, 23);
  assert.equal(r.concreteBags, 23 * 2 + 4 * 3);
  assert.equal(qty(r, "fence_panel_wood"), 26);
  assert.equal(qty(r, "fence_gate"), 2);
  assert.equal(qty(r, "fence_gate_hardware"), 2);
  assert.equal(qty(r, "fence_bracket"), 96);
  assert.equal(qty(r, "fence_screws_box"), 3);
  assert.equal(qty(r, "fence_labor_ft"), 200);
  assert.equal(qty(r, "fence_removal_ft"), 0);
});

test("fence: partial panel rounds up, separate runs add end posts, removal", () => {
  const r = fenceTakeoff(
    { linearFeet: 50, panelWidth: 6, material: "vinyl", gates: [], runs: 2, removeOld: true },
    settings,
  );
  assert.equal(r.panels, 9); // 50 / 6 = 8.33
  assert.equal(r.posts, 11); // 9 + 2 runs
  assert.equal(qty(r, "fence_post_vinyl"), 11);
  assert.equal(qty(r, "fence_removal_ft"), 50);
  assert.equal(qty(r, "fence_gate_post"), 0);
});

test("fence: nothing entered gives nothing", () => {
  const r = fenceTakeoff({ linearFeet: 0, panelWidth: 8, material: "wood", gates: [], runs: 1, removeOld: false }, settings);
  assert.equal(r.lines.length, 0);
});

test("paint: 12x14 room, 8 ft walls, 1 door, 2 windows, ceiling and primer", () => {
  const r = paintTakeoff(
    { length: 12, width: 14, height: 8, doors: 1, windows: 2, wallSqft: 0, ceiling: true, primer: true, rooms: 1 },
    settings,
  );
  // walls: 2*(12+14)*8 = 416 - 21 - 30 = 365; ceiling 168
  assert.equal(r.wallArea, 365);
  assert.equal(r.ceilingArea, 168);
  assert.equal(r.paintArea, 533);
  assert.equal(r.gallons, Math.ceil((533 * 2) / 350)); // 4
  assert.equal(r.primerGallons, 2);
  assert.equal(qty(r, "paint_labor_sqft"), 533);
});

test("paint: wall area typed directly, 3 rooms", () => {
  const r = paintTakeoff(
    { length: 0, width: 0, height: 0, doors: 0, windows: 0, wallSqft: 300, ceiling: false, primer: false, rooms: 3 },
    settings,
  );
  assert.equal(r.paintArea, 900);
  assert.equal(r.gallons, 6);
  assert.equal(qty(r, "primer_gallon"), 0);
  assert.equal(qty(r, "paint_drop_cloth"), 3);
});

test("owner prices and settings override the defaults", () => {
  const s = resolveSettings({ fence_bags_per_post: 1, paint_coats: "x" });
  assert.equal(s.fence_bags_per_post, 1);
  assert.equal(s.paint_coats, SETTING_DEFAULTS.paint_coats);
  assert.equal(priceOf("fence_gate", { fence_gate: 9900 }), 9900);
  assert.equal(priceOf("fence_gate", {}), MATERIALS.fence_gate.cents);
});

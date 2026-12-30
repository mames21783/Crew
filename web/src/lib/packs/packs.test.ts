// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { PACKS, MATERIALS, getPack, runPack, materialPrice, ruleValue } from "./index.ts";
import { isTrade } from "../../config/trades.ts";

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
    assert.ok(isTrade(p.trade), `${p.id} belongs to a known trade`);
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
  assert.equal(r.summary.es, "Madera en paneles: 26 paneles, 27 postes, 58 bolsas de concreto");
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

const pack = (id: string) => getPack(id)!;

test("landscaping: mulch, rock and sod", () => {
  const mulch = runPack(pack("landscaping"), { job: "mulch", area_sqft: 400 });
  assert.equal(mulch.numbers.yards, 4); // 3.7 yards, rounded up to the half yard
  assert.equal(qty(mulch, "land_delivery"), 1);
  assert.equal(qty(mulch, "land_labor_mulch_yard"), 4);
  const rock = runPack(pack("landscaping"), { job: "rock", area_sqft: 300, depth_in: 2, fabric: true });
  assert.equal(rock.numbers.yards, 2);
  assert.equal(rock.numbers.tons, 3); // 2.8 tons, rounded up
  assert.equal(qty(rock, "land_fabric_roll"), 1);
  const sod = runPack(pack("landscaping"), { job: "sod", area_sqft: 1000, remove_old: true });
  assert.equal(sod.numbers.pallets, 3);
  assert.equal(qty(sod, "land_labor_removal_sqft"), 1000);
  assert.equal(qty(sod, "land_delivery"), 0);
});

test("cleaning: hours by size, bathrooms and kind of cleaning", () => {
  const std = runPack(pack("cleaning"), { sqft: 1800 });
  assert.equal(std.numbers.hoursPerVisit, 5); // 3.6 + 2 baths × 0.5 = 4.6, rounded up
  assert.equal(std.numbers.onSite, 2.5);
  assert.equal(runPack(pack("cleaning"), { sqft: 1800, job: "deep" }).numbers.hoursPerVisit, 7);
  const move = runPack(pack("cleaning"), { sqft: 1800, job: "move", oven: true, visits: 2 });
  assert.equal(move.numbers.hoursPerVisit, 9.5);
  assert.equal(qty(move, "clean_labor_hour"), 19);
  assert.equal(qty(move, "clean_oven"), 2);
  assert.equal(runPack(pack("cleaning"), { sqft: 300, bathrooms: 1 }).numbers.hoursPerVisit, 2); // minimum
});

test("concrete: 20×10 patio with rebar, and a small pad in bags", () => {
  const r = runPack(pack("concrete"), { length: 20, width: 10 });
  assert.equal(r.numbers.yards, 2.75);
  assert.equal(qty(r, "conc_short_load"), 1);
  assert.equal(r.numbers.gravelTons, 3.5);
  assert.equal(r.numbers.rebarSticks, 16);
  assert.equal(qty(r, "conc_form_ft"), 60);
  assert.equal(qty(r, "conc_labor_sqft"), 200);
  const pad = runPack(pack("concrete"), { length: 4, width: 4, reinforcement: "none", gravel_in: 0 });
  assert.equal(pad.numbers.bags, 12);
  assert.equal(qty(pad, "conc_readymix_yard"), 0);
  assert.equal(qty(pad, "conc_short_load"), 0);
});

test("drywall: 12×14 room with ceiling", () => {
  const r = runPack(pack("drywall"), { length: 12, width: 14, ceiling: true });
  assert.equal(r.numbers.wallArea, 380);
  assert.equal(r.numbers.area, 548);
  assert.equal(r.numbers.sheets, 19);
  assert.equal(r.numbers.buckets, 2);
  assert.equal(qty(r, "dw_tape_roll"), 1);
  assert.equal(runPack(pack("drywall"), { wall_sqft: 548, sheet: "4x12" }).numbers.sheets, 13);
});

test("roofing: 1,800 sq ft house at 6/12 with one layer off", () => {
  const r = runPack(pack("roofing"), { footprint_sqft: 1800, eaves_ft: 120, rakes_ft: 80, ridge_ft: 40, pipes: 2 });
  assert.equal(r.numbers.roofSquares, 20.12);
  assert.equal(r.numbers.bundles, 67);
  assert.equal(r.numbers.dumpsters, 1);
  assert.equal(qty(r, "roof_underlayment_roll"), 3);
  assert.equal(qty(r, "roof_ice_water_roll"), 2); // 360 sq ft of eaves
  assert.equal(qty(r, "roof_starter_bundle"), 2);
  assert.equal(qty(r, "roof_drip_edge"), 21);
  assert.equal(qty(r, "roof_ridge_bundle"), 2);
  assert.equal(qty(r, "roof_pipe_boot"), 2);
  const measured = runPack(pack("roofing"), { squares: 30, layers: 2 });
  assert.equal(qty(measured, "roof_tearoff_square"), 60);
  assert.equal(measured.numbers.dumpsters, 2);
});

test("pavers: 20×12 patio and a 30 ft × 3 ft wall", () => {
  const patio = runPack(pack("pavers"), { length: 20, width: 12 });
  assert.equal(patio.numbers.area, 240);
  assert.equal(patio.numbers.pavers, 252);
  assert.equal(patio.numbers.base, 4.5);
  assert.equal(patio.numbers.poly, 4);
  assert.equal(qty(patio, "pav_edge_ft"), 64);
  const wall = runPack(pack("pavers"), { job: "wall", length: 30, height: 3 });
  assert.equal(wall.numbers.blocks, 142);
  assert.equal(wall.numbers.caps, 23);
  assert.equal(wall.numbers.gravel, 6.5);
  assert.equal(qty(wall, "pav_drain_ft"), 30);
});

test("flooring: boxes, carpet and underlayment", () => {
  assert.equal(runPack(pack("flooring"), { length: 12, width: 14 }).numbers.boxes, 10);
  const carpet = runPack(pack("flooring"), { length: 12, width: 14, material: "carpet" });
  assert.equal(carpet.numbers.carpetSqft, 185);
  assert.equal(qty(carpet, "floor_carpet_labor_sqft"), 168);
  assert.equal(qty(carpet, "floor_labor_sqft"), 0);
  const laminate = runPack(pack("flooring"), { area_sqft: 168, material: "laminate", baseboard: true });
  assert.equal(laminate.numbers.underlayment, 2);
  assert.ok(qty(laminate, "floor_baseboard_ft") > 0);
});

test("tile: 8×10 floor with backer board, and a diagonal layout", () => {
  const r = runPack(pack("tile"), { length: 8, width: 10, backer: true });
  assert.equal(r.numbers.tiles, 88);
  assert.equal(r.numbers.thinset, 2);
  assert.equal(r.numbers.grout, 1);
  assert.equal(r.numbers.backer, 6);
  assert.equal(runPack(pack("tile"), { area_sqft: 80, diagonal: true }).numbers.tiles, 92);
});

test("decks: 16×12 pressure-treated deck", () => {
  const r = runPack(pack("decks"), { length: 16, width: 12, railing_ft: 28 });
  assert.equal(r.numbers.boards, 29);
  assert.equal(r.numbers.joists, 13);
  assert.equal(qty(r, "deck_joist_ft"), 156);
  assert.equal(r.numbers.posts, 6);
  assert.equal(qty(r, "deck_concrete_bag"), 18);
  assert.equal(qty(r, "deck_hanger"), 26);
  assert.equal(qty(r, "deck_railing_ft"), 28);
});

test("siding: 160 ft house, 10 windows, 2 doors", () => {
  const r = runPack(pack("siding"), { perimeter_ft: 160, windows: 10, doors: 2 });
  assert.equal(r.numbers.area, 1248);
  assert.equal(r.numbers.squares, 14);
  assert.equal(qty(r, "side_wrap_roll"), 2);
  assert.equal(qty(r, "side_j_channel"), 16);
  assert.equal(qty(r, "side_corner"), 4);
  assert.equal(qty(r, "side_starter"), 14);
});

test("gutters: 140 ft on a two-story house", () => {
  const r = runPack(pack("gutters"), { length_ft: 140, stories: "2", guards: true });
  assert.equal(r.numbers.downspouts, 4);
  assert.equal(qty(r, "gut_downspout_ft"), 80);
  assert.equal(r.numbers.hangers, 70);
  assert.equal(qty(r, "gut_elbow"), 12);
  assert.equal(qty(r, "gut_sealant"), 4);
  assert.equal(qty(r, "gut_guard_ft"), 140);
});

test("framing: 40 ft of wall, 2 openings, 2 corners, sheathed", () => {
  const r = runPack(pack("framing"), { wall_ft: 40, openings: 2, corners: 2, sheathing: true });
  assert.equal(r.numbers.studs, 43);
  assert.equal(qty(r, "frame_plate_ft"), 120);
  assert.equal(qty(r, "frame_header_ft"), 16);
  assert.equal(r.numbers.sheets, 11);
});

test("demolition: dumpsters by area and weight", () => {
  assert.equal(runPack(pack("demolition"), { area_sqft: 200 }).numbers.dumpsters, 1);
  assert.equal(runPack(pack("demolition"), { area_sqft: 600, kind: "heavy" }).numbers.dumpsters, 2);
});

test("junk removal: half a truck plus a full load and two mattresses", () => {
  const r = runPack(pack("junk_removal"), { load: "0.5", extra_loads: 1, mattresses: 2 });
  assert.equal(qty(r, "junk_load"), 1.5);
  assert.equal(qty(r, "junk_mattress"), 2);
});

test("pressure washing: house, driveway and a sealed deck", () => {
  const r = runPack(pack("pressure_washing"), { house_sqft: 2000, flat_sqft: 800, deck_sqft: 300, seal: true });
  assert.equal(r.numbers.chemical, 5);
  assert.equal(r.numbers.sealer, 2);
  assert.equal(qty(r, "pw_seal_sqft"), 300);
});

test("tree service: one medium tree and 20 inches of stumps", () => {
  const r = runPack(pack("tree_service"), { remove_medium: 1, stump_inches: 20 });
  assert.equal(qty(r, "tree_remove_medium"), 1);
  assert.equal(qty(r, "tree_haul"), 1);
  assert.equal(qty(r, "tree_stump_inch"), 20);
});

test("masonry: block wall, brick veneer and stucco", () => {
  const block = runPack(pack("masonry"), { length: 30, height: 4 });
  assert.equal(block.numbers.blocks, 142);
  assert.equal(block.numbers.mortar, 11); // Quikrete: an 80 lb bag lays about 13 blocks
  assert.equal(block.numbers.rebar, 4);
  const brick = runPack(pack("masonry"), { job: "brick", area_sqft: 100 });
  assert.equal(brick.numbers.bricks, 709);
  assert.equal(brick.numbers.mortar, 20); // ...or about 37 bricks
  assert.equal(brick.numbers.ties, 38);
  const stucco = runPack(pack("masonry"), { job: "stucco", area_sqft: 200 });
  assert.equal(stucco.numbers.base, 8);
  assert.equal(stucco.numbers.finish, 3);
  assert.equal(stucco.numbers.lath, 13);
});

test("insulation: blown-in attic and batts", () => {
  assert.equal(runPack(pack("insulation"), { area_sqft: 1200 }).numbers.bags, 36);
  assert.equal(runPack(pack("insulation"), { area_sqft: 400, kind: "batts" }).numbers.bags, 8);
});

test("windows and doors: 5 windows and a front door", () => {
  const r = runPack(pack("windows_doors"), { window: 5, ext_door: 1 });
  assert.equal(qty(r, "wd_removal"), 6);
  assert.equal(qty(r, "wd_window"), 5);
  assert.equal(qty(r, "wd_window_labor"), 5);
  assert.equal(qty(r, "wd_trim_set"), 6);
});

test("flat-rate trades: jobs, parts, hours and a service call", () => {
  const r = runPack(pack("plumbing"), { water_heater: 1, drain: 2, hours: 1.5, service_call: true });
  assert.equal(qty(r, "plb_water_heater"), 1);
  assert.equal(qty(r, "plb_water_heater_parts"), 1);
  assert.equal(qty(r, "plb_drain"), 2);
  assert.equal(qty(r, "plb_hour"), 1.5);
  assert.equal(qty(r, "plb_service_call"), 1);
  // Refrigerant is parts only: no $0 labor line.
  const ac = runPack(pack("hvac"), { refrigerant_lb: 3 });
  assert.deepEqual(ac.lines.map((l) => [l.key, l.quantity]), [["hvac_refrigerant_lb_parts", 3]]);
  // A service call alone, with no work, adds nothing.
  assert.deepEqual(runPack(pack("electrical"), { service_call: true }).lines, []);
  for (const id of ["electrical", "pools", "irrigation", "handyman"]) assert.ok(getPack(id), id);
});

test("fence: chain link, 150 ft, 4 ft tall, one gate", () => {
  const r = runPack(fence, { linear_feet: 150, material: "chain_link", height: 4, gates: 1 });
  assert.equal(r.numbers.posts, 17);
  assert.equal(qty(r, "fence_cl_terminal_post"), 4);
  assert.equal(qty(r, "fence_cl_line_post"), 13);
  assert.equal(qty(r, "fence_cl_fabric_roll"), 3);
  assert.equal(qty(r, "fence_cl_top_rail"), 14);
  assert.equal(qty(r, "fence_cl_tension_band"), 12);
  assert.equal(qty(r, "fence_cl_ties_bag"), 3);
  assert.equal(qty(r, "fence_concrete_bag"), 38);
  assert.equal(qty(r, "fence_cl_gate"), 1);
  assert.equal(qty(r, "fence_labor_cl_ft"), 150);
  assert.equal(qty(r, "fence_panel_wood"), 0);
});

test("fence: wood privacy built on site and picket", () => {
  const built = runPack(fence, { linear_feet: 100, material: "wood_built" });
  assert.equal(built.numbers.posts, 14);
  assert.equal(qty(built, "fence_rail_2x4"), 38);
  assert.equal(qty(built, "fence_picket_privacy"), 230);
  assert.equal(qty(built, "fence_screws_box"), 2);
  assert.equal(qty(built, "fence_concrete_bag"), 28);
  assert.equal(qty(built, "fence_labor_built_ft"), 100);
  const picket = runPack(fence, { linear_feet: 50, material: "picket", height: 4 });
  assert.equal(qty(picket, "fence_picket_short"), 105);
  assert.equal(qty(picket, "fence_rail_2x4"), 13);
});

test("fence: split rail and farm wire", () => {
  const sr = runPack(fence, { linear_feet: 100, material: "split_rail" });
  assert.equal(qty(sr, "fence_sr_post"), 11);
  assert.equal(qty(sr, "fence_sr_rail"), 20);
  assert.equal(qty(sr, "fence_concrete_bag"), 0);
  const farm = runPack(fence, { linear_feet: 660, material: "farm" });
  assert.equal(qty(farm, "fence_farm_wire_roll"), 2);
  assert.equal(qty(farm, "fence_farm_t_post"), 65);
  assert.equal(qty(farm, "fence_farm_corner_post"), 2);
  assert.equal(qty(farm, "fence_farm_brace_rail"), 2);
  assert.equal(qty(farm, "fence_farm_clips_bag"), 7);
  assert.equal(qty(farm, "fence_concrete_bag"), 6);
  assert.equal(qty(farm, "fence_labor_rural_ft"), 660);
});

test("fence: aluminum defaults to 6 ft panels, 1 bag per post, no brackets", () => {
  const r = runPack(fence, { linear_feet: 300, material: "aluminum", gates: 1 });
  assert.equal(qty(r, "fence_panel_aluminum"), 53);
  assert.equal(r.numbers.posts, 52);
  assert.equal(qty(r, "fence_post_aluminum"), 50);
  assert.equal(qty(r, "fence_concrete_bag"), 56);
  assert.equal(qty(r, "fence_bracket"), 0);
  assert.equal(qty(r, "fence_screws_box"), 0);
  assert.equal(r.lines.find((l) => l.key === "fence_gate_aluminum")!.unit_price_cents, 45000);
});

test("fence: aluminum with a pool gate", () => {
  const r = runPack(fence, { linear_feet: 60, material: "aluminum", gates: 1, pool_gates: true });
  assert.equal(qty(r, "fence_panel_aluminum"), 11);
  assert.equal(qty(r, "fence_post_aluminum"), 10);
  assert.equal(qty(r, "fence_gate_aluminum"), 1);
  assert.equal(qty(r, "fence_pool_gate_kit"), 1);
  assert.equal(qty(r, "fence_gate_hardware"), 0);
  assert.equal(qty(r, "fence_labor_metal_ft"), 60);
});

test("fence: every type works and returns nothing without a length", () => {
  const type = fence.fields.find((f) => f.id === "material")!;
  assert.equal(type.type, "choice");
  if (type.type !== "choice") return;
  assert.equal(type.options.length, 10);
  for (const o of type.options) {
    assert.ok(runPack(fence, { linear_feet: 120, material: o.value, gates: 1 }).lines.length > 3, o.value);
    assert.deepEqual(runPack(fence, { material: o.value }).lines, [], `${o.value} empty`);
  }
});

test("a size typed with a comma for thousands is not read as a tiny one", () => {
  const roofing = getPack("roofing")!;
  const size = roofing.fields.find((f) => f.type === "number")!.id;
  assert.deepEqual(runPack(roofing, { [size]: "1,800" }).lines, runPack(roofing, { [size]: "1800" }).lines);
});

test("moving: by home size, by the owner's own crew and hours, and only a piano", () => {
  const moving = getPack("moving")!;
  const two = runPack(moving, { home: "2" });
  assert.deepEqual(two.numbers, { crew: 3, hours: 6 });
  assert.equal(qty(two, "move_labor_hour"), 18);
  assert.equal(qty(two, "move_truck"), 1);
  // Fewer people take longer; the work is the same.
  assert.deepEqual(runPack(moving, { home: "2", movers: 2 }).numbers, { crew: 2, hours: 9 });
  assert.equal(qty(runPack(moving, { movers: 2, hours: 1 }), "move_labor_hour"), 6); // 3 hour minimum
  const piano = runPack(moving, { pianos: 1 });
  assert.deepEqual(piano.lines.map((l) => l.key), ["move_piano"]);
  assert.deepEqual(runPack(moving, {}).lines, []);
});

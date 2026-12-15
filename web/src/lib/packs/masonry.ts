import { fmt, lines, round2, type Pack, type PackResult } from "./types.ts";

export const masonry: Pack = {
  id: "masonry",
  trade: "masonry",
  es: "Albañilería y estuco",
  en: "Masonry and stucco",
  materials: {
    mas_block: { es: "Block de concreto 8×8×16", en: "8×8×16 concrete block", kind: "material", cents: 250 },
    mas_brick: { es: "Ladrillo", en: "Brick", kind: "material", cents: 80 },
    mas_mortar_bag: { es: "Mortero tipo S (bolsa 80 lb)", en: "Type S mortar (80 lb bag)", kind: "material", cents: 1200 },
    mas_rebar_stick: { es: "Varilla #4 (20 pies)", en: "#4 rebar (20 ft)", kind: "material", cents: 1400 },
    mas_wall_tie: { es: "Amarre para ladrillo", en: "Brick tie", kind: "material", cents: 30 },
    mas_stucco_base_bag: { es: "Estuco base (bolsa 80 lb)", en: "Stucco base coat (80 lb bag)", kind: "material", cents: 1500 },
    mas_stucco_finish_bag: { es: "Estuco de acabado (bolsa)", en: "Stucco finish coat (bag)", kind: "material", cents: 2500 },
    mas_lath_sheet: { es: "Malla metálica (hoja 27\"×8')", en: "Metal lath (27\"×8' sheet)", kind: "material", cents: 1000 },
    mas_block_labor_sqft: { es: "Pegar block (por pie²)", en: "Block laying (per sq ft)", kind: "labor", cents: 1500 },
    mas_brick_labor_sqft: { es: "Pegar ladrillo (por pie²)", en: "Brick laying (per sq ft)", kind: "labor", cents: 1800 },
    mas_stucco_labor_sqft: { es: "Aplicar estuco (por pie²)", en: "Stucco application (per sq ft)", kind: "labor", cents: 800 },
  },
  settings: {
    mas_waste_percent: { es: "Material extra (%)", en: "Extra material (%)", value: 5 },
    mas_blocks_per_mortar_bag: { es: "Blocks por bolsa de mortero", en: "Blocks per bag of mortar", value: 30 },
    mas_bricks_per_mortar_bag: { es: "Ladrillos por bolsa de mortero", en: "Bricks per bag of mortar", value: 140 },
    mas_sqft_per_base_bag: { es: "Pies² por bolsa de estuco base", en: "Sq ft per bag of base coat", value: 25 },
    mas_sqft_per_finish_bag: { es: "Pies² por bolsa de acabado", en: "Sq ft per bag of finish coat", value: 70 },
  },
  fields: [
    {
      id: "job", type: "choice", value: "block", es: "Trabajo", en: "Job",
      options: [
        { value: "block", es: "Muro de block", en: "Block wall" },
        { value: "brick", es: "Ladrillo (fachada)", en: "Brick veneer" },
        { value: "stucco", es: "Estuco", en: "Stucco" },
      ],
    },
    { id: "length", type: "number", value: null, placeholder: "30", es: "Largo (pies)", en: "Length (ft)" },
    { id: "height", type: "number", value: null, placeholder: "4", es: "Alto (pies)", en: "Height (ft)" },
    { id: "area_sqft", type: "number", value: null, es: "O escribe el área (pies²)", en: "Or type the area (sq ft)" },
  ],
  compute: ({ num, text, rule, line }): PackResult => {
    const job = text("job");
    const length = num("length");
    const area = round2(num("area_sqft") > 0 ? num("area_sqft") : length * num("height"));
    const has = area > 0;
    const waste = 1 + rule("mas_waste_percent") / 100;
    const sq = { es: `${fmt(area)} pies²`, en: `${fmt(area)} sq ft` };
    if (job === "stucco") {
      const base = has ? Math.ceil(area / Math.max(1, rule("mas_sqft_per_base_bag"))) : 0;
      const finish = has ? Math.ceil(area / Math.max(1, rule("mas_sqft_per_finish_bag"))) : 0;
      const lath = has ? Math.ceil((area * 1.1) / 18) : 0;
      return {
        numbers: { area, base, finish, lath },
        summary: { es: `${fmt(area)} pies² de estuco`, en: `${fmt(area)} sq ft of stucco` },
        lines: lines(
          line("mas_lath_sheet", lath, { es: "18 pies² por hoja + 10%", en: "18 sq ft per sheet + 10%" }),
          line("mas_stucco_base_bag", base, { es: `${rule("mas_sqft_per_base_bag")} pies² por bolsa`, en: `${rule("mas_sqft_per_base_bag")} sq ft per bag` }),
          line("mas_stucco_finish_bag", finish, { es: `${rule("mas_sqft_per_finish_bag")} pies² por bolsa`, en: `${rule("mas_sqft_per_finish_bag")} sq ft per bag` }),
          line("mas_stucco_labor_sqft", area, sq),
        ),
      };
    }
    if (job === "brick") {
      const bricks = has ? Math.ceil(area * 6.75 * waste) : 0;
      const mortar = bricks > 0 ? Math.ceil(bricks / Math.max(1, rule("mas_bricks_per_mortar_bag"))) : 0;
      const ties = has ? Math.ceil(area / 2.67) : 0;
      return {
        numbers: { area, bricks, mortar, ties },
        summary: { es: `${fmt(area)} pies² · ${bricks} ladrillos`, en: `${fmt(area)} sq ft · ${bricks} bricks` },
        lines: lines(
          line("mas_brick", bricks, { es: `6.75 por pie² + ${rule("mas_waste_percent")}%`, en: `6.75 per sq ft + ${rule("mas_waste_percent")}%` }),
          line("mas_mortar_bag", mortar, { es: `${rule("mas_bricks_per_mortar_bag")} ladrillos por bolsa`, en: `${rule("mas_bricks_per_mortar_bag")} bricks per bag` }),
          line("mas_wall_tie", ties, { es: "Uno cada 2.67 pies²", en: "One per 2.67 sq ft" }),
          line("mas_brick_labor_sqft", area, sq),
        ),
      };
    }
    const blocks = has ? Math.ceil(area * 1.125 * waste) : 0;
    const mortar = blocks > 0 ? Math.ceil(blocks / Math.max(1, rule("mas_blocks_per_mortar_bag"))) : 0;
    // A vertical bar every 4 ft, the height of the wall, plus a bond-beam bar along the top.
    const height = num("height");
    const rebarFeet = has && length > 0 && height > 0 ? (Math.floor(length / 4) + 1) * height + length : 0;
    const rebar = Math.ceil((rebarFeet * 1.1) / 20);
    return {
      numbers: { area, blocks, mortar, rebar },
      summary: { es: `${fmt(area)} pies² · ${blocks} blocks`, en: `${fmt(area)} sq ft · ${blocks} blocks` },
      lines: lines(
        line("mas_block", blocks, { es: `1.125 por pie² + ${rule("mas_waste_percent")}%`, en: `1.125 per sq ft + ${rule("mas_waste_percent")}%` }),
        line("mas_mortar_bag", mortar, { es: `${rule("mas_blocks_per_mortar_bag")} blocks por bolsa`, en: `${rule("mas_blocks_per_mortar_bag")} blocks per bag` }),
        line("mas_rebar_stick", rebar, { es: "Una varilla vertical cada 4 pies + una arriba", en: "A vertical bar every 4 ft + one along the top" }),
        line("mas_block_labor_sqft", area, sq),
      ),
    };
  },
};

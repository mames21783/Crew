import { fmt, lines, round2, type Pack, type PackResult } from "./types.ts";

/** Bulk material is sold by the half ton. */
const halfTon = (cubicFt: number, tonsPerYard: number) => (cubicFt > 0 ? Math.ceil((cubicFt / 27) * tonsPerYard * 2) / 2 : 0);

export const pavers: Pack = {
  id: "pavers",
  trade: "pavers",
  es: "Adoquines y muros",
  en: "Pavers and walls",
  materials: {
    pav_paver_sqft: { es: "Adoquín (pie²)", en: "Pavers (sq ft)", kind: "material", cents: 400 },
    pav_base_ton: { es: "Grava para base (tonelada)", en: "Base gravel (ton)", kind: "material", cents: 4500 },
    pav_sand_ton: { es: "Arena para asentar (tonelada)", en: "Bedding sand (ton)", kind: "material", cents: 5000 },
    pav_poly_bag: { es: "Arena polimérica (bolsa)", en: "Polymeric sand (bag)", kind: "material", cents: 3000 },
    pav_edge_ft: { es: "Borde de contención (pie lineal)", en: "Edge restraint (linear ft)", kind: "material", cents: 150 },
    pav_wall_block: { es: "Bloque para muro", en: "Wall block", kind: "material", cents: 400 },
    pav_wall_cap: { es: "Tapa de muro", en: "Wall cap", kind: "material", cents: 600 },
    pav_drain_ft: { es: "Tubo de drenaje perforado (pie)", en: "Perforated drain pipe (ft)", kind: "material", cents: 100 },
    pav_labor_sqft: { es: "Instalación de adoquín (por pie²)", en: "Paver installation (per sq ft)", kind: "labor", cents: 1200 },
    pav_wall_labor_sqft: { es: "Construcción de muro (por pie² de cara)", en: "Wall build (per sq ft of face)", kind: "labor", cents: 2500 },
  },
  settings: {
    pav_waste_percent: { es: "Adoquín o bloque extra (%)", en: "Extra pavers or block (%)", value: 5 },
    pav_base_tons_per_yard: { es: "Toneladas de grava por yarda", en: "Tons of gravel per yard", value: 1.4 },
    pav_sand_tons_per_yard: { es: "Toneladas de arena por yarda", en: "Tons of sand per yard", value: 1.35 },
    pav_sqft_per_poly_bag: { es: "Pies² por bolsa de arena polimérica", en: "Sq ft per bag of polymeric sand", value: 60 },
    pav_blocks_per_sqft: { es: "Bloques por pie² de muro", en: "Blocks per sq ft of wall", value: 1.5 },
    pav_caps_per_ft: { es: "Tapas por pie de muro", en: "Caps per ft of wall", value: 0.75 },
  },
  fields: [
    {
      id: "job", type: "choice", value: "patio", es: "Trabajo", en: "Job",
      options: [
        { value: "patio", es: "Patio o entrada de adoquín", en: "Paver patio or walkway" },
        { value: "wall", es: "Muro de contención", en: "Retaining wall" },
      ],
    },
    { id: "length", type: "number", value: null, placeholder: "20", es: "Largo (pies)", en: "Length (ft)" },
    { id: "width", type: "number", value: null, placeholder: "12", es: "Ancho del patio (pies)", en: "Patio width (ft)" },
    { id: "height", type: "number", value: null, placeholder: "3", es: "Alto del muro (pies)", en: "Wall height (ft)" },
    { id: "area_sqft", type: "number", value: null, es: "O escribe el área del patio (pies²)", en: "Or type the patio area (sq ft)" },
    { id: "base_in", type: "number", value: 4, es: "Base de grava (pulgadas)", en: "Gravel base (inches)" },
  ],
  compute: ({ num, text, rule, line }): PackResult => {
    const wall = text("job") === "wall";
    const length = num("length");
    const waste = 1 + rule("pav_waste_percent") / 100;
    if (wall) {
      const height = num("height");
      const face = round2(length * height);
      const blocks = face > 0 ? Math.ceil(face * rule("pav_blocks_per_sqft") * waste) : 0;
      const caps = face > 0 ? Math.ceil(length * rule("pav_caps_per_ft")) : 0;
      // A 2 ft wide, 6 in deep leveling pad, plus 1 ft of drain gravel behind the wall.
      const gravel = face > 0 ? halfTon(length * 2 * 0.5 + length * height, rule("pav_base_tons_per_yard")) : 0;
      return {
        numbers: { face, blocks, caps, gravel },
        summary: { es: `${fmt(face)} pies² de muro · ${blocks} bloques`, en: `${fmt(face)} sq ft of wall · ${blocks} blocks` },
        lines: lines(
          line("pav_wall_block", blocks, {
            es: `${fmt(length)} × ${fmt(height)} pies × ${rule("pav_blocks_per_sqft")} + ${rule("pav_waste_percent")}%`,
            en: `${fmt(length)} × ${fmt(height)} ft × ${rule("pav_blocks_per_sqft")} + ${rule("pav_waste_percent")}%`,
          }),
          line("pav_wall_cap", caps, { es: `${rule("pav_caps_per_ft")} por pie`, en: `${rule("pav_caps_per_ft")} per ft` }),
          line("pav_base_ton", gravel, { es: "Base de 2 pies × 6\" + 1 pie de grava de drenaje atrás", en: "2 ft × 6\" pad + 1 ft of drain gravel behind" }),
          line("pav_drain_ft", face > 0 ? length : 0, { es: "Largo del muro", en: "Wall length" }),
          line("pav_wall_labor_sqft", face, { es: `${fmt(face)} pies² de cara`, en: `${fmt(face)} sq ft of face` }),
        ),
      };
    }
    const width = num("width");
    const area = round2(num("area_sqft") > 0 ? num("area_sqft") : length * width);
    const perimeter = num("area_sqft") > 0 ? Math.ceil(Math.sqrt(area) * 4) : 2 * (length + width);
    const pavers = area > 0 ? Math.ceil(area * waste) : 0;
    const base = halfTon((area * num("base_in")) / 12, rule("pav_base_tons_per_yard"));
    const sand = halfTon(area / 12, rule("pav_sand_tons_per_yard"));
    const poly = area > 0 ? Math.ceil(area / Math.max(1, rule("pav_sqft_per_poly_bag"))) : 0;
    return {
      numbers: { area, pavers, base, sand, poly },
      summary: { es: `${fmt(area)} pies² de adoquín`, en: `${fmt(area)} sq ft of pavers` },
      lines: lines(
        line("pav_paver_sqft", pavers, { es: `${fmt(area)} pies² + ${rule("pav_waste_percent")}%`, en: `${fmt(area)} sq ft + ${rule("pav_waste_percent")}%` }),
        line("pav_base_ton", base, { es: `${fmt(num("base_in"))}" de base`, en: `${fmt(num("base_in"))}" base` }),
        line("pav_sand_ton", sand, { es: "1\" de arena", en: "1\" of sand" }),
        line("pav_poly_bag", poly, { es: `${rule("pav_sqft_per_poly_bag")} pies² por bolsa`, en: `${rule("pav_sqft_per_poly_bag")} sq ft per bag` }),
        line("pav_edge_ft", area > 0 ? perimeter : 0, { es: "Perímetro", en: "Perimeter" }),
        line("pav_labor_sqft", area, { es: `${fmt(area)} pies²`, en: `${fmt(area)} sq ft` }),
      ),
    };
  },
};

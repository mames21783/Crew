import { fmt, lines, round2, type Pack } from "./types.ts";

export const tile: Pack = {
  id: "tile",
  trade: "tile",
  es: "Azulejo",
  en: "Tile",
  materials: {
    tile_sqft: { es: "Azulejo (pie²)", en: "Tile (sq ft)", kind: "material", cents: 400 },
    tile_thinset_bag: { es: "Pegamento thinset (bolsa 50 lb)", en: "Thinset (50 lb bag)", kind: "material", cents: 2500 },
    tile_grout_bag: { es: "Boquilla / grout (bolsa 25 lb)", en: "Grout (25 lb bag)", kind: "material", cents: 2500 },
    tile_backer_sheet: { es: "Tablero de cemento (3×5)", en: "Cement backer board (3×5)", kind: "material", cents: 1500 },
    tile_waterproof_gallon: { es: "Impermeabilizante (galón)", en: "Waterproofing membrane (gallon)", kind: "material", cents: 6000 },
    tile_labor_sqft: { es: "Instalación de azulejo (por pie²)", en: "Tile installation (per sq ft)", kind: "labor", cents: 1000 },
    tile_removal_sqft: { es: "Quitar azulejo viejo (por pie²)", en: "Old tile removal (per sq ft)", kind: "labor", cents: 300 },
    tile_backer_labor_sqft: { es: "Instalar tablero de cemento (por pie²)", en: "Backer board installation (per sq ft)", kind: "labor", cents: 200 },
  },
  settings: {
    tile_waste_percent: { es: "Azulejo extra por cortes (%)", en: "Extra tile for cuts (%)", value: 10 },
    tile_diagonal_extra_percent: { es: "Extra si va en diagonal (%)", en: "Extra for a diagonal layout (%)", value: 5 },
    tile_sqft_per_thinset_small: { es: "Pies² por bolsa de thinset (azulejo chico)", en: "Sq ft per thinset bag (small tile)", value: 90 },
    tile_sqft_per_thinset_large: { es: "Pies² por bolsa de thinset (azulejo grande)", en: "Sq ft per thinset bag (large tile)", value: 50 },
    tile_sqft_per_grout_bag: { es: "Pies² por bolsa de grout", en: "Sq ft per bag of grout", value: 100 },
    tile_sqft_per_waterproof_gallon: { es: "Pies² por galón de impermeabilizante", en: "Sq ft per gallon of waterproofing", value: 50 },
  },
  fields: [
    { id: "length", type: "number", value: null, placeholder: "8", es: "Largo (pies)", en: "Length (ft)" },
    { id: "width", type: "number", value: null, placeholder: "10", es: "Ancho o alto (pies)", en: "Width or height (ft)" },
    { id: "area_sqft", type: "number", value: null, es: "O escribe el área (pies²)", en: "Or type the area (sq ft)" },
    {
      id: "size", type: "choice", value: "large", es: "Tamaño del azulejo", en: "Tile size",
      options: [
        { value: "small", es: "Chico (hasta 12\")", en: "Small (up to 12\")" },
        { value: "large", es: "Grande (más de 12\")", en: "Large (over 12\")" },
      ],
    },
    { id: "diagonal", type: "check", value: false, es: "En diagonal", en: "Diagonal layout" },
    { id: "backer", type: "check", value: false, es: "Tablero de cemento", en: "Backer board" },
    { id: "waterproof", type: "check", value: false, es: "Impermeabilizar (regadera)", en: "Waterproof (shower)" },
    { id: "remove_old", type: "check", value: false, es: "Quitar azulejo viejo", en: "Remove old tile" },
  ],
  compute: ({ num, text, check, rule, line }) => {
    const area = round2(num("area_sqft") > 0 ? num("area_sqft") : num("length") * num("width"));
    const has = area > 0;
    const wastePct = rule("tile_waste_percent") + (check("diagonal") ? rule("tile_diagonal_extra_percent") : 0);
    const tiles = has ? Math.ceil(area * (1 + wastePct / 100)) : 0;
    const perThinset = text("size") === "small" ? rule("tile_sqft_per_thinset_small") : rule("tile_sqft_per_thinset_large");
    const thinset = has ? Math.ceil(area / Math.max(1, perThinset)) : 0;
    const grout = has ? Math.ceil(area / Math.max(1, rule("tile_sqft_per_grout_bag"))) : 0;
    const backer = has && check("backer") ? Math.ceil((area * 1.1) / 15) : 0;
    const waterproof = has && check("waterproof") ? Math.ceil(area / Math.max(1, rule("tile_sqft_per_waterproof_gallon"))) : 0;

    return {
      numbers: { area, tiles, thinset, grout, backer, waterproof },
      summary: { es: `${fmt(area)} pies² · ${tiles} pies² de azulejo`, en: `${fmt(area)} sq ft · ${tiles} sq ft of tile` },
      lines: lines(
        line("tile_removal_sqft", check("remove_old") ? area : 0, { es: `${fmt(area)} pies²`, en: `${fmt(area)} sq ft` }),
        line("tile_sqft", tiles, { es: `${fmt(area)} pies² + ${wastePct}%`, en: `${fmt(area)} sq ft + ${wastePct}%` }),
        line("tile_thinset_bag", thinset, { es: `${perThinset} pies² por bolsa`, en: `${perThinset} sq ft per bag` }),
        line("tile_grout_bag", grout, { es: `${rule("tile_sqft_per_grout_bag")} pies² por bolsa`, en: `${rule("tile_sqft_per_grout_bag")} sq ft per bag` }),
        line("tile_backer_sheet", backer, { es: "15 pies² por hoja + 10%", en: "15 sq ft per sheet + 10%" }),
        line("tile_waterproof_gallon", waterproof, { es: `${rule("tile_sqft_per_waterproof_gallon")} pies² por galón`, en: `${rule("tile_sqft_per_waterproof_gallon")} sq ft per gallon` }),
        line("tile_backer_labor_sqft", backer > 0 ? area : 0, { es: `${fmt(area)} pies²`, en: `${fmt(area)} sq ft` }),
        line("tile_labor_sqft", area, { es: `${fmt(area)} pies²`, en: `${fmt(area)} sq ft` }),
      ),
    };
  },
};

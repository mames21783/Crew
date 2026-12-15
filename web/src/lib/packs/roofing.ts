import { fmt, lines, round2, type Pack } from "./types.ts";

/** How much bigger the roof is than the flat area under it, by pitch. */
const PITCH: Record<string, number> = {
  "0": 1, "3": 1.031, "4": 1.054, "5": 1.083, "6": 1.118, "7": 1.158, "8": 1.202,
  "9": 1.25, "10": 1.302, "12": 1.414,
};

export const roofing: Pack = {
  id: "roofing",
  trade: "roofing",
  es: "Techos",
  en: "Roofing",
  materials: {
    roof_shingle_bundle: { es: "Tejas arquitectónicas (bulto)", en: "Architectural shingles (bundle)", kind: "material", cents: 4000 },
    roof_underlayment_roll: { es: "Underlayment sintético (rollo de 10 squares)", en: "Synthetic underlayment (10-square roll)", kind: "material", cents: 10000 },
    roof_ice_water_roll: { es: "Membrana contra hielo y agua (rollo 200 pies²)", en: "Ice and water shield (200 sq ft roll)", kind: "material", cents: 12000 },
    roof_starter_bundle: { es: "Teja de arranque (bulto ~100 pies)", en: "Starter strip (bundle, ~100 ft)", kind: "material", cents: 5500 },
    roof_ridge_bundle: { es: "Teja de cumbrera (bulto ~25 pies)", en: "Ridge cap (bundle, ~25 ft)", kind: "material", cents: 6500 },
    roof_drip_edge: { es: "Gotero / drip edge (10 pies)", en: "Drip edge (10 ft)", kind: "material", cents: 1000 },
    roof_nails_box: { es: "Clavos para techo (caja)", en: "Roofing nails (box)", kind: "material", cents: 4500 },
    roof_pipe_boot: { es: "Bota para tubo", en: "Pipe boot", kind: "material", cents: 1500 },
    roof_vent: { es: "Ventila de techo", en: "Roof vent", kind: "material", cents: 3000 },
    roof_dumpster: { es: "Contenedor de basura", en: "Dumpster", kind: "other", cents: 45000 },
    roof_permit: { es: "Permiso", en: "Permit", kind: "other", cents: 25000 },
    roof_labor_square: { es: "Instalación de techo (por square)", en: "Roof installation (per square)", kind: "labor", cents: 25000 },
    roof_tearoff_square: { es: "Quitar techo viejo (por square, por capa)", en: "Tear-off (per square, per layer)", kind: "labor", cents: 12500 },
  },
  settings: {
    roof_waste_percent: { es: "Teja extra por cortes (%)", en: "Extra shingles for cuts (%)", value: 10 },
    roof_bundles_per_square: { es: "Bultos de teja por square", en: "Shingle bundles per square", value: 3 },
    roof_squares_per_nail_box: { es: "Squares por caja de clavos", en: "Squares per box of nails", value: 15 },
    roof_squares_per_dumpster: { es: "Squares (por capa) por contenedor", en: "Squares (per layer) per dumpster", value: 30 },
    roof_ice_rows: { es: "Filas de membrana en las orillas de abajo", en: "Rows of ice and water at the eaves", value: 1 },
  },
  fields: [
    {
      id: "footprint_sqft", type: "number", value: null, placeholder: "1800",
      es: "Área de la casa vista desde arriba (pies²)", en: "House area seen from above (sq ft)",
      help: { es: "Incluye los aleros. O escribe los squares abajo.", en: "Include the overhangs. Or type the squares below." },
    },
    {
      id: "pitch", type: "choice", value: "6", es: "Inclinación", en: "Pitch",
      options: ["3", "4", "5", "6", "7", "8", "9", "10", "12"].map((p) => ({ value: p, es: `${p}/12`, en: `${p}/12` })),
    },
    { id: "squares", type: "number", value: null, es: "O squares medidos (1 square = 100 pies²)", en: "Or measured squares (1 square = 100 sq ft)" },
    { id: "layers", type: "number", value: 1, es: "Capas viejas a quitar", en: "Old layers to tear off" },
    { id: "eaves_ft", type: "number", value: null, es: "Orillas de abajo (pies)", en: "Eaves (ft)" },
    { id: "rakes_ft", type: "number", value: null, es: "Orillas inclinadas (pies)", en: "Rakes (ft)" },
    { id: "ridge_ft", type: "number", value: null, es: "Cumbrera y limatesas (pies)", en: "Ridges and hips (ft)" },
    { id: "valleys_ft", type: "number", value: null, es: "Limahoyas / valles (pies)", en: "Valleys (ft)" },
    { id: "pipes", type: "number", value: 0, es: "Tubos que salen del techo", en: "Pipes through the roof" },
    { id: "vents", type: "number", value: 0, es: "Ventilas", en: "Vents" },
    { id: "permit", type: "check", value: false, es: "Permiso", en: "Permit" },
  ],
  compute: ({ num, text, check, rule, line }) => {
    const factor = PITCH[text("pitch")] ?? 1;
    const measured = num("squares");
    const roofSquares = round2(measured > 0 ? measured : (num("footprint_sqft") * factor) / 100);
    const has = roofSquares > 0;
    // Shingles are bought by the third of a square (one bundle).
    const squares = has ? Math.ceil(roofSquares * (1 + rule("roof_waste_percent") / 100) * 3) / 3 : 0;
    const bundles = Math.ceil(round2(squares * rule("roof_bundles_per_square")));
    const layers = Math.floor(num("layers"));
    const eaves = num("eaves_ft");
    const rakes = num("rakes_ft");
    const ridge = num("ridge_ft");
    const valleys = num("valleys_ft");
    const iceSqft = eaves * 3 * rule("roof_ice_rows") + valleys * 3;
    const dumpsters = has && layers > 0 ? Math.ceil((roofSquares * layers) / Math.max(1, rule("roof_squares_per_dumpster"))) : 0;
    const on = (n: number) => (has ? n : 0);

    return {
      numbers: { roofSquares, squares, bundles, dumpsters },
      summary: {
        es: `${fmt(roofSquares)} squares de techo · ${bundles} bultos de teja`,
        en: `${fmt(roofSquares)} roof squares · ${bundles} bundles of shingles`,
      },
      lines: lines(
        line("roof_tearoff_square", has ? roofSquares * layers : 0, {
          es: `${fmt(roofSquares)} squares × ${layers} ${layers === 1 ? "capa" : "capas"}`,
          en: `${fmt(roofSquares)} squares × ${layers} ${layers === 1 ? "layer" : "layers"}`,
        }),
        line("roof_dumpster", dumpsters, {
          es: `${rule("roof_squares_per_dumpster")} squares por contenedor`,
          en: `${rule("roof_squares_per_dumpster")} squares per dumpster`,
        }),
        line("roof_shingle_bundle", bundles, measured > 0
          ? { es: `${fmt(roofSquares)} squares + ${rule("roof_waste_percent")}% × ${rule("roof_bundles_per_square")} bultos`, en: `${fmt(roofSquares)} squares + ${rule("roof_waste_percent")}% × ${rule("roof_bundles_per_square")} bundles` }
          : { es: `${fmt(num("footprint_sqft"))} pies² × ${factor} (inclinación ${text("pitch")}/12) + ${rule("roof_waste_percent")}%`, en: `${fmt(num("footprint_sqft"))} sq ft × ${factor} (${text("pitch")}/12 pitch) + ${rule("roof_waste_percent")}%` }),
        line("roof_underlayment_roll", has ? Math.ceil(roofSquares / 10) : 0, { es: "10 squares por rollo", en: "10 squares per roll" }),
        line("roof_ice_water_roll", on(iceSqft > 0 ? Math.ceil(iceSqft / 200) : 0), {
          es: `Orillas de abajo y valles, 3 pies de ancho: ${fmt(iceSqft)} pies²`,
          en: `Eaves and valleys, 3 ft wide: ${fmt(iceSqft)} sq ft`,
        }),
        line("roof_starter_bundle", on(eaves + rakes > 0 ? Math.ceil((eaves + rakes) / 100) : 0), {
          es: `${fmt(eaves + rakes)} pies de orillas`, en: `${fmt(eaves + rakes)} ft of edges`,
        }),
        line("roof_drip_edge", on(eaves + rakes > 0 ? Math.ceil(((eaves + rakes) * 1.05) / 10) : 0), {
          es: `${fmt(eaves + rakes)} pies + 5% ÷ 10`, en: `${fmt(eaves + rakes)} ft + 5% ÷ 10`,
        }),
        line("roof_ridge_bundle", on(ridge > 0 ? Math.ceil(ridge / 25) : 0), { es: `${fmt(ridge)} pies ÷ 25`, en: `${fmt(ridge)} ft ÷ 25` }),
        line("roof_nails_box", has ? Math.ceil(roofSquares / Math.max(1, rule("roof_squares_per_nail_box"))) : 0, {
          es: `${rule("roof_squares_per_nail_box")} squares por caja`, en: `${rule("roof_squares_per_nail_box")} squares per box`,
        }),
        line("roof_pipe_boot", on(Math.floor(num("pipes"))), { es: "Por tubo", en: "Per pipe" }),
        line("roof_vent", on(Math.floor(num("vents"))), { es: "Por ventila", en: "Per vent" }),
        line("roof_permit", check("permit") && has ? 1 : 0, { es: "1 permiso", en: "1 permit" }),
        line("roof_labor_square", roofSquares, { es: `${fmt(roofSquares)} squares`, en: `${fmt(roofSquares)} squares` }),
      ),
    };
  },
};

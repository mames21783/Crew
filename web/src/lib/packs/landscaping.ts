import { fmt, lines, round2, type Pack } from "./types.ts";

/** Bulk material is sold by the half yard or half ton. */
const half = (n: number) => (n > 0 ? Math.ceil(n * 2) / 2 : 0);

export const landscaping: Pack = {
  id: "landscaping",
  trade: "landscaping",
  es: "Jardinería",
  en: "Landscaping",
  materials: {
    land_mulch_yard: { es: "Mulch (yarda cúbica)", en: "Mulch (cubic yard)", kind: "material", cents: 4000 },
    land_rock_ton: { es: "Piedra decorativa (tonelada)", en: "Decorative rock (ton)", kind: "material", cents: 10000 },
    land_topsoil_yard: { es: "Tierra (yarda cúbica)", en: "Topsoil (cubic yard)", kind: "material", cents: 4500 },
    land_sod_pallet: { es: "Pasto en rollo (tarima)", en: "Sod (pallet)", kind: "material", cents: 25000 },
    land_seed_bag: { es: "Semilla de pasto (bolsa)", en: "Grass seed (bag)", kind: "material", cents: 8000 },
    land_fabric_roll: { es: "Malla antihierba (rollo)", en: "Landscape fabric (roll)", kind: "material", cents: 4000 },
    land_edging_ft: { es: "Borde para jardín (pie lineal)", en: "Landscape edging (linear ft)", kind: "material", cents: 200 },
    land_shrub: { es: "Arbusto", en: "Shrub", kind: "material", cents: 3500 },
    land_tree: { es: "Árbol", en: "Tree", kind: "material", cents: 15000 },
    land_delivery: { es: "Entrega de material a granel", en: "Bulk material delivery", kind: "other", cents: 7500 },
    land_labor_mulch_yard: { es: "Poner mulch o tierra (por yarda)", en: "Spread mulch or soil (per yard)", kind: "labor", cents: 5000 },
    land_labor_rock_ton: { es: "Poner piedra (por tonelada)", en: "Spread rock (per ton)", kind: "labor", cents: 7500 },
    land_labor_sod_sqft: { es: "Instalar pasto en rollo (por pie²)", en: "Sod installation (per sq ft)", kind: "labor", cents: 75 },
    land_labor_seed_sqft: { es: "Sembrar pasto (por pie²)", en: "Seeding (per sq ft)", kind: "labor", cents: 15 },
    land_labor_removal_sqft: { es: "Quitar pasto o material viejo (por pie²)", en: "Remove old grass or material (per sq ft)", kind: "labor", cents: 100 },
    land_labor_edging_ft: { es: "Instalar borde (por pie lineal)", en: "Edging installation (per linear ft)", kind: "labor", cents: 300 },
    land_labor_plant: { es: "Plantar arbusto", en: "Plant a shrub", kind: "labor", cents: 2500 },
    land_labor_tree: { es: "Plantar árbol", en: "Plant a tree", kind: "labor", cents: 10000 },
  },
  settings: {
    land_rock_tons_per_yard: { es: "Toneladas de piedra por yarda", en: "Tons of rock per yard", value: 1.4 },
    land_sod_sqft_per_pallet: { es: "Pies² de pasto por tarima", en: "Sq ft of sod per pallet", value: 450 },
    land_sod_extra_percent: { es: "Pasto extra por cortes (%)", en: "Extra sod for cuts (%)", value: 5 },
    land_seed_sqft_per_bag: { es: "Pies² que cubre una bolsa de semilla", en: "Sq ft one bag of seed covers", value: 1000 },
    land_fabric_sqft_per_roll: { es: "Pies² de malla por rollo", en: "Sq ft of fabric per roll", value: 300 },
  },
  sizes: [["area_sqft"]],
  extrasStandAlone: true,
  fields: [
    {
      id: "job", type: "choice", value: "mulch", es: "Trabajo", en: "Job",
      options: [
        { value: "mulch", es: "Mulch", en: "Mulch" },
        { value: "rock", es: "Piedra", en: "Rock" },
        { value: "sod", es: "Pasto en rollo", en: "Sod" },
        { value: "seed", es: "Sembrar pasto", en: "Seed" },
        { value: "topsoil", es: "Tierra", en: "Topsoil" },
      ],
    },
    { id: "area_sqft", type: "number", value: null, placeholder: "400", es: "Área (pies²)", en: "Area (sq ft)" },
    {
      id: "depth_in", type: "number", value: 3, es: "Espesor (pulgadas)", en: "Depth (inches)",
      help: { es: "Para mulch, piedra o tierra. Mulch: 2–3. Piedra: 2–3.", en: "For mulch, rock or soil. Mulch: 2–3. Rock: 2–3." },
    },
    { id: "edging_ft", type: "number", value: 0, es: "Borde (pies lineales)", en: "Edging (linear ft)" },
    { id: "shrubs", type: "number", value: 0, es: "Arbustos a plantar", en: "Shrubs to plant" },
    { id: "trees", type: "number", value: 0, es: "Árboles a plantar", en: "Trees to plant" },
    { id: "fabric", type: "check", value: false, es: "Malla antihierba", en: "Landscape fabric" },
    { id: "remove_old", type: "check", value: false, es: "Quitar lo viejo primero", en: "Remove old first" },
  ],
  compute: ({ num, text, check, rule, line }) => {
    const job = text("job");
    const area = num("area_sqft");
    const depth = num("depth_in");
    const bulk = job === "mulch" || job === "rock" || job === "topsoil";
    const yards = bulk ? half((area * depth) / 12 / 27) : 0;
    const tons = job === "rock" ? half(yards * rule("land_rock_tons_per_yard")) : 0;
    const sodSqft = job === "sod" ? area * (1 + rule("land_sod_extra_percent") / 100) : 0;
    const pallets = sodSqft > 0 ? Math.ceil(sodSqft / Math.max(1, rule("land_sod_sqft_per_pallet"))) : 0;
    const seedBags = job === "seed" && area > 0 ? Math.ceil(area / Math.max(1, rule("land_seed_sqft_per_bag"))) : 0;
    const fabricRolls = check("fabric") && area > 0 && job !== "sod" && job !== "seed"
      ? Math.ceil(area / Math.max(1, rule("land_fabric_sqft_per_roll"))) : 0;
    const edging = num("edging_ft");
    const shrubs = Math.floor(num("shrubs"));
    const trees = Math.floor(num("trees"));
    const yardWhy = { es: `${fmt(area)} pies² × ${fmt(depth)}" ÷ 12 ÷ 27 = ${fmt(round2((area * depth) / 324))} yardas`, en: `${fmt(area)} sq ft × ${fmt(depth)}" ÷ 12 ÷ 27 = ${fmt(round2((area * depth) / 324))} yards` };

    const summary = area <= 0 ? { es: "Falta el área", en: "No area yet" } : {
      mulch: { es: `${fmt(yards)} yardas de mulch`, en: `${fmt(yards)} yards of mulch` },
      rock: { es: `${fmt(tons)} toneladas de piedra`, en: `${fmt(tons)} tons of rock` },
      topsoil: { es: `${fmt(yards)} yardas de tierra`, en: `${fmt(yards)} yards of topsoil` },
      sod: { es: `${pallets} tarimas de pasto (${fmt(area)} pies²)`, en: `${pallets} pallets of sod (${fmt(area)} sq ft)` },
      seed: { es: `${seedBags} bolsas de semilla (${fmt(area)} pies²)`, en: `${seedBags} bags of seed (${fmt(area)} sq ft)` },
    }[job] ?? { es: "", en: "" };

    return {
      numbers: { yards, tons, pallets, seedBags, fabricRolls },
      summary,
      lines: lines(
        line("land_labor_removal_sqft", check("remove_old") ? area : 0, { es: `${fmt(area)} pies²`, en: `${fmt(area)} sq ft` }),
        job === "mulch" ? line("land_mulch_yard", yards, yardWhy) : null,
        job === "topsoil" ? line("land_topsoil_yard", yards, yardWhy) : null,
        job === "rock" ? line("land_rock_ton", tons, {
          es: `${fmt(yards)} yardas × ${rule("land_rock_tons_per_yard")} toneladas por yarda`,
          en: `${fmt(yards)} yards × ${rule("land_rock_tons_per_yard")} tons per yard`,
        }) : null,
        line("land_sod_pallet", pallets, {
          es: `${fmt(area)} pies² + ${rule("land_sod_extra_percent")}% ÷ ${rule("land_sod_sqft_per_pallet")} por tarima`,
          en: `${fmt(area)} sq ft + ${rule("land_sod_extra_percent")}% ÷ ${rule("land_sod_sqft_per_pallet")} per pallet`,
        }),
        line("land_seed_bag", seedBags, { es: `${rule("land_seed_sqft_per_bag")} pies² por bolsa`, en: `${rule("land_seed_sqft_per_bag")} sq ft per bag` }),
        line("land_fabric_roll", fabricRolls, { es: `${rule("land_fabric_sqft_per_roll")} pies² por rollo`, en: `${rule("land_fabric_sqft_per_roll")} sq ft per roll` }),
        line("land_edging_ft", edging, { es: "Pies lineales", en: "Linear ft" }),
        line("land_shrub", shrubs, { es: "Por planta", en: "Each" }),
        line("land_tree", trees, { es: "Por árbol", en: "Each" }),
        line("land_delivery", bulk && yards > 0 ? 1 : 0, { es: "1 entrega", en: "1 delivery" }),
        job === "mulch" || job === "topsoil" ? line("land_labor_mulch_yard", yards, { es: `${fmt(yards)} yardas`, en: `${fmt(yards)} yards` }) : null,
        job === "rock" ? line("land_labor_rock_ton", tons, { es: `${fmt(tons)} toneladas`, en: `${fmt(tons)} tons` }) : null,
        job === "sod" ? line("land_labor_sod_sqft", area, { es: `${fmt(area)} pies²`, en: `${fmt(area)} sq ft` }) : null,
        job === "seed" ? line("land_labor_seed_sqft", area, { es: `${fmt(area)} pies²`, en: `${fmt(area)} sq ft` }) : null,
        line("land_labor_edging_ft", edging, { es: "Pies lineales", en: "Linear ft" }),
        line("land_labor_plant", shrubs, { es: "Por planta", en: "Each" }),
        line("land_labor_tree", trees, { es: "Por árbol", en: "Each" }),
      ),
    };
  },
};

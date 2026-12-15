import { fmt, lines, round2, type Pack } from "./types.ts";

export const concrete: Pack = {
  id: "concrete",
  trade: "concrete",
  es: "Concreto",
  en: "Concrete",
  materials: {
    conc_readymix_yard: { es: "Concreto premezclado (yarda cúbica)", en: "Ready-mix concrete (cubic yard)", kind: "material", cents: 16500 },
    conc_bag_80: { es: "Concreto en bolsa (80 lb)", en: "Bagged concrete (80 lb)", kind: "material", cents: 700 },
    conc_short_load: { es: "Cargo por carga pequeña", en: "Short-load fee", kind: "other", cents: 15000 },
    conc_fiber_yard: { es: "Fibra para concreto (por yarda)", en: "Concrete fiber (per yard)", kind: "material", cents: 2000 },
    conc_gravel_ton: { es: "Grava para base (tonelada)", en: "Base gravel (ton)", kind: "material", cents: 4500 },
    conc_rebar_stick: { es: "Varilla #4 (20 pies)", en: "#4 rebar (20 ft)", kind: "material", cents: 1400 },
    conc_mesh_sheet: { es: "Malla de alambre (5×10 pies)", en: "Wire mesh sheet (5×10 ft)", kind: "material", cents: 1200 },
    conc_form_ft: { es: "Cimbra / formas (pie lineal)", en: "Form boards (linear ft)", kind: "material", cents: 150 },
    conc_pump: { es: "Bomba de concreto", en: "Concrete pump", kind: "other", cents: 60000 },
    conc_labor_sqft: { es: "Colar y acabar concreto (por pie²)", en: "Pour and finish concrete (per sq ft)", kind: "labor", cents: 500 },
    conc_removal_sqft: { es: "Quitar concreto viejo (por pie²)", en: "Old concrete removal (per sq ft)", kind: "labor", cents: 300 },
  },
  settings: {
    conc_waste_percent: { es: "Concreto extra (%)", en: "Extra concrete (%)", value: 10 },
    conc_short_load_under: { es: "Cargo por carga pequeña si son menos de (yardas)", en: "Short-load fee under (yards)", value: 4 },
    conc_bags_under: { es: "Usar bolsas si son menos de (yardas)", en: "Use bags under (yards)", value: 1 },
    conc_bags_per_yard: { es: "Bolsas de 80 lb por yarda", en: "80 lb bags per yard", value: 45 },
    conc_gravel_tons_per_yard: { es: "Toneladas de grava por yarda", en: "Tons of gravel per yard", value: 1.4 },
    conc_rebar_spacing_in: { es: "Separación de varilla (pulgadas)", en: "Rebar spacing (inches)", value: 18 },
  },
  fields: [
    { id: "length", type: "number", value: null, placeholder: "20", es: "Largo (pies)", en: "Length (ft)" },
    { id: "width", type: "number", value: null, placeholder: "10", es: "Ancho (pies)", en: "Width (ft)" },
    { id: "thickness_in", type: "number", value: 4, es: "Espesor (pulgadas)", en: "Thickness (inches)" },
    { id: "gravel_in", type: "number", value: 4, es: "Base de grava (pulgadas)", en: "Gravel base (inches)" },
    {
      id: "reinforcement", type: "choice", value: "rebar", es: "Refuerzo", en: "Reinforcement",
      options: [
        { value: "rebar", es: "Varilla", en: "Rebar" },
        { value: "mesh", es: "Malla", en: "Wire mesh" },
        { value: "fiber", es: "Fibra", en: "Fiber" },
        { value: "none", es: "Ninguno", en: "None" },
      ],
    },
    { id: "remove_old", type: "check", value: false, es: "Quitar concreto viejo", en: "Remove old concrete" },
    { id: "pump", type: "check", value: false, es: "Necesita bomba", en: "Needs a pump" },
  ],
  compute: ({ num, text, check, rule, line }) => {
    const length = num("length");
    const width = num("width");
    const area = round2(length * width);
    const thickness = num("thickness_in");
    const exact = (area * thickness) / 12 / 27;
    // Ready-mix is ordered by the quarter yard.
    const yards = exact > 0 ? Math.ceil(exact * (1 + rule("conc_waste_percent") / 100) * 4) / 4 : 0;
    const bagged = yards > 0 && yards < rule("conc_bags_under");
    const bags = bagged ? Math.ceil(yards * rule("conc_bags_per_yard")) : 0;
    const readyMix = bagged ? 0 : yards;
    const shortLoad = readyMix > 0 && readyMix < rule("conc_short_load_under") ? 1 : 0;
    const gravelYards = (area * num("gravel_in")) / 12 / 27;
    const gravelTons = gravelYards > 0 ? Math.ceil(gravelYards * rule("conc_gravel_tons_per_yard") * 2) / 2 : 0;
    const reinforcement = text("reinforcement");
    // A grid both ways, with 10% extra for overlaps.
    const spacing = Math.max(1, rule("conc_rebar_spacing_in")) / 12;
    const rebarFeet = area > 0 && reinforcement === "rebar"
      ? (Math.floor(width / spacing) + 1) * length + (Math.floor(length / spacing) + 1) * width : 0;
    const rebarSticks = Math.ceil((rebarFeet * 1.1) / 20);
    const meshSheets = area > 0 && reinforcement === "mesh" ? Math.ceil((area * 1.1) / 50) : 0;
    const perimeter = area > 0 ? 2 * (length + width) : 0;

    return {
      numbers: { area, yards, bags, readyMix, gravelTons, rebarSticks, meshSheets },
      summary: {
        es: `${fmt(area)} pies² · ${bagged ? `${bags} bolsas de concreto` : `${fmt(yards)} yardas de concreto`}`,
        en: `${fmt(area)} sq ft · ${bagged ? `${bags} bags of concrete` : `${fmt(yards)} yards of concrete`}`,
      },
      lines: lines(
        line("conc_removal_sqft", check("remove_old") ? area : 0, { es: `${fmt(area)} pies²`, en: `${fmt(area)} sq ft` }),
        line("conc_gravel_ton", gravelTons, {
          es: `${fmt(area)} pies² × ${fmt(num("gravel_in"))}" de base × ${rule("conc_gravel_tons_per_yard")} ton por yarda`,
          en: `${fmt(area)} sq ft × ${fmt(num("gravel_in"))}" base × ${rule("conc_gravel_tons_per_yard")} tons per yard`,
        }),
        line("conc_form_ft", perimeter, { es: `Perímetro ${fmt(perimeter)} pies`, en: `Perimeter ${fmt(perimeter)} ft` }),
        line("conc_rebar_stick", rebarSticks, {
          es: `Cuadrícula cada ${rule("conc_rebar_spacing_in")}": ${fmt(rebarFeet)} pies + 10% ÷ 20`,
          en: `Grid every ${rule("conc_rebar_spacing_in")}": ${fmt(rebarFeet)} ft + 10% ÷ 20`,
        }),
        line("conc_mesh_sheet", meshSheets, { es: "50 pies² por hoja + 10%", en: "50 sq ft per sheet + 10%" }),
        line("conc_readymix_yard", readyMix, {
          es: `${fmt(area)} pies² × ${fmt(thickness)}" ÷ 12 ÷ 27 + ${rule("conc_waste_percent")}%`,
          en: `${fmt(area)} sq ft × ${fmt(thickness)}" ÷ 12 ÷ 27 + ${rule("conc_waste_percent")}%`,
        }),
        line("conc_bag_80", bags, {
          es: `${fmt(yards)} yardas × ${rule("conc_bags_per_yard")} bolsas por yarda`,
          en: `${fmt(yards)} yards × ${rule("conc_bags_per_yard")} bags per yard`,
        }),
        line("conc_short_load", shortLoad, { es: `Menos de ${rule("conc_short_load_under")} yardas`, en: `Under ${rule("conc_short_load_under")} yards` }),
        line("conc_fiber_yard", reinforcement === "fiber" ? readyMix : 0, { es: "Por yarda", en: "Per yard" }),
        line("conc_pump", check("pump") && yards > 0 ? 1 : 0, { es: "1 visita", en: "1 visit" }),
        line("conc_labor_sqft", area, { es: `${fmt(length)} × ${fmt(width)} pies`, en: `${fmt(length)} × ${fmt(width)} ft` }),
      ),
    };
  },
};

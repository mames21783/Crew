import { fmt, lines, type Pack } from "./types.ts";

export const gutters: Pack = {
  id: "gutters",
  trade: "gutters",
  es: "Canaletas",
  en: "Gutters",
  materials: {
    gut_gutter_ft: { es: "Canaleta de aluminio 5\" (pie)", en: "5\" aluminum gutter (ft)", kind: "material", cents: 400 },
    gut_downspout_ft: { es: "Bajante (pie)", en: "Downspout (ft)", kind: "material", cents: 300 },
    gut_hanger: { es: "Gancho oculto", en: "Hidden hanger", kind: "material", cents: 200 },
    gut_end_cap: { es: "Tapa de canaleta", en: "End cap", kind: "material", cents: 400 },
    gut_outlet: { es: "Salida para bajante", en: "Downspout outlet", kind: "material", cents: 500 },
    gut_elbow: { es: "Codo de bajante", en: "Downspout elbow", kind: "material", cents: 400 },
    gut_corner: { es: "Esquina de canaleta", en: "Gutter corner", kind: "material", cents: 1500 },
    gut_sealant: { es: "Sellador (tubo)", en: "Sealant (tube)", kind: "material", cents: 800 },
    gut_guard_ft: { es: "Protector de canaleta (pie)", en: "Gutter guard (ft)", kind: "material", cents: 300 },
    gut_labor_ft: { es: "Instalación de canaleta (por pie)", en: "Gutter installation (per ft)", kind: "labor", cents: 600 },
    gut_downspout_labor: { es: "Instalar bajante", en: "Downspout installation", kind: "labor", cents: 4000 },
    gut_guard_labor_ft: { es: "Instalar protector (por pie)", en: "Gutter guard installation (per ft)", kind: "labor", cents: 200 },
    gut_removal_ft: { es: "Quitar canaleta vieja (por pie)", en: "Old gutter removal (per ft)", kind: "labor", cents: 150 },
  },
  settings: {
    gut_feet_per_downspout: { es: "Pies de canaleta por bajante", en: "Feet of gutter per downspout", value: 35 },
    gut_hanger_spacing_ft: { es: "Separación de ganchos (pies)", en: "Hanger spacing (ft)", value: 2 },
    gut_feet_per_sealant: { es: "Pies por tubo de sellador", en: "Feet per tube of sealant", value: 40 },
  },
  fields: [
    { id: "length_ft", type: "number", value: null, placeholder: "140", es: "Largo de canaleta (pies)", en: "Gutter length (ft)" },
    {
      id: "stories", type: "choice", value: "1", es: "Pisos de la casa", en: "Stories",
      options: [{ value: "1", es: "1 piso", en: "1 story" }, { value: "2", es: "2 pisos", en: "2 stories" }],
    },
    { id: "downspouts", type: "number", value: null, es: "Bajantes (vacío = calcular)", en: "Downspouts (empty = work it out)" },
    { id: "corners", type: "number", value: 0, es: "Esquinas", en: "Corners" },
    { id: "runs", type: "number", value: 1, es: "Tramos separados", en: "Separate runs" },
    { id: "guards", type: "check", value: false, es: "Protector de canaleta", en: "Gutter guards" },
    { id: "remove_old", type: "check", value: false, es: "Quitar canaleta vieja", en: "Remove old gutters" },
  ],
  compute: ({ num, text, check, rule, line }) => {
    const length = num("length_ft");
    const has = length > 0;
    const runs = Math.max(1, Math.floor(num("runs") || 1));
    const downspouts = !has ? 0 : num("downspouts") > 0
      ? Math.floor(num("downspouts"))
      : Math.max(runs, Math.ceil(length / Math.max(1, rule("gut_feet_per_downspout"))));
    const spoutLength = text("stories") === "2" ? 20 : 10;
    const hangers = has ? Math.ceil(length / Math.max(0.5, rule("gut_hanger_spacing_ft"))) : 0;

    return {
      numbers: { downspouts, hangers },
      summary: { es: `${fmt(length)} pies de canaleta · ${downspouts} bajantes`, en: `${fmt(length)} ft of gutter · ${downspouts} downspouts` },
      lines: lines(
        line("gut_removal_ft", check("remove_old") ? length : 0, { es: `${fmt(length)} pies`, en: `${fmt(length)} ft` }),
        line("gut_gutter_ft", length, { es: `${fmt(length)} pies`, en: `${fmt(length)} ft` }),
        line("gut_downspout_ft", downspouts * spoutLength, { es: `${downspouts} bajantes × ${spoutLength} pies`, en: `${downspouts} downspouts × ${spoutLength} ft` }),
        line("gut_hanger", hangers, { es: `Uno cada ${rule("gut_hanger_spacing_ft")} pies`, en: `One every ${rule("gut_hanger_spacing_ft")} ft` }),
        line("gut_end_cap", has ? runs * 2 : 0, { es: "2 por tramo", en: "2 per run" }),
        line("gut_outlet", downspouts, { es: "1 por bajante", en: "1 per downspout" }),
        line("gut_elbow", downspouts * 3, { es: "3 por bajante", en: "3 per downspout" }),
        line("gut_corner", has ? Math.floor(num("corners")) : 0, { es: "Por esquina", en: "Per corner" }),
        line("gut_sealant", has ? Math.ceil(length / Math.max(1, rule("gut_feet_per_sealant"))) : 0, {
          es: `${rule("gut_feet_per_sealant")} pies por tubo`, en: `${rule("gut_feet_per_sealant")} ft per tube`,
        }),
        line("gut_guard_ft", check("guards") ? length : 0, { es: `${fmt(length)} pies`, en: `${fmt(length)} ft` }),
        line("gut_labor_ft", length, { es: `${fmt(length)} pies`, en: `${fmt(length)} ft` }),
        line("gut_downspout_labor", downspouts, { es: "Por bajante", en: "Per downspout" }),
        line("gut_guard_labor_ft", check("guards") ? length : 0, { es: `${fmt(length)} pies`, en: `${fmt(length)} ft` }),
      ),
    };
  },
};

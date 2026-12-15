import { fmt, lines, round2, type Pack } from "./types.ts";

export const decks: Pack = {
  id: "decks",
  trade: "decks",
  es: "Deck",
  en: "Deck",
  materials: {
    deck_board_pt: { es: "Tabla de deck tratada (16 pies)", en: "Pressure-treated deck board (16 ft)", kind: "material", cents: 2000 },
    deck_board_composite: { es: "Tabla de deck compuesta (16 pies)", en: "Composite deck board (16 ft)", kind: "material", cents: 4500 },
    deck_joist_ft: { es: "Viga 2×8 tratada (pie lineal)", en: "2×8 pressure-treated joist (linear ft)", kind: "material", cents: 150 },
    deck_beam_ft: { es: "Viga 2×10 tratada para trabe (pie lineal)", en: "2×10 pressure-treated beam (linear ft)", kind: "material", cents: 200 },
    deck_post: { es: "Poste 6×6 tratado", en: "6×6 pressure-treated post", kind: "material", cents: 4500 },
    deck_concrete_bag: { es: "Concreto para zapatas (bolsa 80 lb)", en: "Footing concrete (80 lb bag)", kind: "material", cents: 700 },
    deck_hanger: { es: "Colgador de viga", en: "Joist hanger", kind: "material", cents: 200 },
    deck_screws_box: { es: "Tornillos para deck (caja)", en: "Deck screws (box)", kind: "material", cents: 4000 },
    deck_railing_ft: { es: "Barandal (pie lineal)", en: "Railing (linear ft)", kind: "material", cents: 3000 },
    deck_stair_step: { es: "Escalón (materiales)", en: "Stair step (materials)", kind: "material", cents: 6000 },
    deck_permit: { es: "Permiso", en: "Permit", kind: "other", cents: 20000 },
    deck_labor_sqft: { es: "Construcción de deck (por pie²)", en: "Deck build (per sq ft)", kind: "labor", cents: 1500 },
    deck_railing_labor_ft: { es: "Instalar barandal (por pie lineal)", en: "Railing installation (per linear ft)", kind: "labor", cents: 1500 },
    deck_stair_labor_step: { es: "Construir escalón", en: "Build a stair step", kind: "labor", cents: 5000 },
  },
  settings: {
    deck_waste_percent: { es: "Tablas extra por cortes (%)", en: "Extra boards for cuts (%)", value: 10 },
    deck_joist_spacing_in: { es: "Separación de vigas (pulgadas)", en: "Joist spacing (inches)", value: 16 },
    deck_post_spacing_ft: { es: "Separación de postes (pies)", en: "Post spacing (ft)", value: 8 },
    deck_bags_per_post: { es: "Bolsas de concreto por poste", en: "Concrete bags per post", value: 3 },
    deck_sqft_per_screw_box: { es: "Pies² por caja de tornillos", en: "Sq ft per box of screws", value: 100 },
  },
  fields: [
    { id: "length", type: "number", value: null, placeholder: "16", es: "Largo, a lo largo de la casa (pies)", en: "Length, along the house (ft)" },
    { id: "width", type: "number", value: null, placeholder: "12", es: "Fondo, saliendo de la casa (pies)", en: "Depth, out from the house (ft)" },
    {
      id: "boards", type: "choice", value: "pt", es: "Tablas", en: "Boards",
      options: [{ value: "pt", es: "Madera tratada", en: "Pressure-treated" }, { value: "composite", es: "Compuesto", en: "Composite" }],
    },
    { id: "railing_ft", type: "number", value: 0, es: "Barandal (pies lineales)", en: "Railing (linear ft)" },
    { id: "steps", type: "number", value: 0, es: "Escalones", en: "Stair steps" },
    { id: "permit", type: "check", value: false, es: "Permiso", en: "Permit" },
  ],
  compute: ({ num, text, check, rule, line }) => {
    const length = num("length");
    const width = num("width");
    const area = round2(length * width);
    const has = area > 0;
    // Boards run along the length; 5.5" board plus a small gap.
    const boardFeet = has ? ((width * 12) / 5.625) * length * (1 + rule("deck_waste_percent") / 100) : 0;
    const boards = Math.ceil(boardFeet / 16);
    const spacing = Math.max(1, rule("deck_joist_spacing_in"));
    const joists = has ? Math.floor((length * 12) / spacing) + 1 : 0;
    const postsPerBeam = has ? Math.ceil(length / Math.max(1, rule("deck_post_spacing_ft"))) + 1 : 0;
    // Two beams (one near the house, one at the outer edge), each on its own row of posts.
    const posts = postsPerBeam * 2;
    const composite = text("boards") === "composite";
    const railing = has ? num("railing_ft") : 0;
    const steps = has ? Math.floor(num("steps")) : 0;

    return {
      numbers: { area, boards, joists, posts },
      summary: { es: `${fmt(area)} pies² · ${boards} tablas · ${joists} vigas · ${posts} postes`, en: `${fmt(area)} sq ft · ${boards} boards · ${joists} joists · ${posts} posts` },
      lines: lines(
        line(composite ? "deck_board_composite" : "deck_board_pt", boards, {
          es: `${fmt(width)} pies ÷ 5⅝" × ${fmt(length)} pies + ${rule("deck_waste_percent")}% ÷ 16`,
          en: `${fmt(width)} ft ÷ 5⅝" × ${fmt(length)} ft + ${rule("deck_waste_percent")}% ÷ 16`,
        }),
        line("deck_joist_ft", joists * width, { es: `${joists} vigas cada ${spacing}" × ${fmt(width)} pies`, en: `${joists} joists every ${spacing}" × ${fmt(width)} ft` }),
        line("deck_beam_ft", has ? length * 2 * 2 : 0, { es: "2 trabes dobles a lo largo", en: "2 doubled beams along the length" }),
        line("deck_post", posts, { es: `2 trabes, un poste cada ${rule("deck_post_spacing_ft")} pies`, en: `2 beams, a post every ${rule("deck_post_spacing_ft")} ft` }),
        line("deck_concrete_bag", posts * rule("deck_bags_per_post"), { es: `${rule("deck_bags_per_post")} por poste`, en: `${rule("deck_bags_per_post")} per post` }),
        line("deck_hanger", joists * 2, { es: "2 por viga", en: "2 per joist" }),
        line("deck_screws_box", has ? Math.ceil(area / Math.max(1, rule("deck_sqft_per_screw_box"))) : 0, {
          es: `${rule("deck_sqft_per_screw_box")} pies² por caja`, en: `${rule("deck_sqft_per_screw_box")} sq ft per box`,
        }),
        line("deck_railing_ft", railing, { es: "Pies lineales", en: "Linear ft" }),
        line("deck_stair_step", steps, { es: "Por escalón", en: "Per step" }),
        line("deck_permit", check("permit") && has ? 1 : 0, { es: "1 permiso", en: "1 permit" }),
        line("deck_labor_sqft", area, { es: `${fmt(length)} × ${fmt(width)} pies`, en: `${fmt(length)} × ${fmt(width)} ft` }),
        line("deck_railing_labor_ft", railing, { es: "Pies lineales", en: "Linear ft" }),
        line("deck_stair_labor_step", steps, { es: "Por escalón", en: "Per step" }),
      ),
    };
  },
};

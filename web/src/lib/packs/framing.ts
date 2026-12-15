import { fmt, lines, type Pack } from "./types.ts";

export const framing: Pack = {
  id: "framing",
  trade: "framing",
  es: "Estructura (framing)",
  en: "Framing",
  materials: {
    frame_stud_2x4: { es: "Montante 2×4 (8 pies)", en: "2×4 stud (8 ft)", kind: "material", cents: 500 },
    frame_stud_2x6: { es: "Montante 2×6 (8 pies)", en: "2×6 stud (8 ft)", kind: "material", cents: 800 },
    frame_plate_ft: { es: "Solera / plate (pie lineal)", en: "Plate lumber (linear ft)", kind: "material", cents: 70 },
    frame_header_ft: { es: "Cabezal 2×10 (pie lineal)", en: "2×10 header (linear ft)", kind: "material", cents: 200 },
    frame_sheathing: { es: "OSB 7/16 (4×8)", en: "7/16 OSB sheathing (4×8)", kind: "material", cents: 1800 },
    frame_nails_box: { es: "Clavos para pistola (caja)", en: "Framing nails (box)", kind: "material", cents: 6000 },
    frame_labor_ft: { es: "Armar pared (por pie lineal)", en: "Wall framing (per linear ft)", kind: "labor", cents: 2500 },
    frame_sheathing_labor_sqft: { es: "Instalar OSB (por pie²)", en: "Sheathing installation (per sq ft)", kind: "labor", cents: 100 },
  },
  settings: {
    frame_spacing_in: { es: "Separación de montantes (pulgadas)", en: "Stud spacing (inches)", value: 16 },
    frame_studs_per_opening: { es: "Montantes extra por puerta o ventana", en: "Extra studs per door or window", value: 4 },
    frame_studs_per_corner: { es: "Montantes extra por esquina", en: "Extra studs per corner", value: 2 },
    frame_wall_ft_per_nail_box: { es: "Pies de pared por caja de clavos", en: "Feet of wall per box of nails", value: 150 },
  },
  fields: [
    { id: "wall_ft", type: "number", value: null, placeholder: "40", es: "Largo de paredes (pies)", en: "Wall length (ft)" },
    { id: "height", type: "number", value: 8, es: "Alto (pies)", en: "Height (ft)" },
    { id: "openings", type: "number", value: 0, es: "Puertas y ventanas", en: "Doors and windows" },
    { id: "corners", type: "number", value: 0, es: "Esquinas y uniones", en: "Corners and tees" },
    {
      id: "stud", type: "choice", value: "2x4", es: "Madera", en: "Lumber",
      options: [{ value: "2x4", es: "2×4", en: "2×4" }, { value: "2x6", es: "2×6 (pared exterior)", en: "2×6 (exterior wall)" }],
    },
    { id: "sheathing", type: "check", value: false, es: "Forrar con OSB", en: "Sheathe with OSB" },
  ],
  compute: ({ num, text, check, rule, line }) => {
    const length = num("wall_ft");
    const height = num("height") || 8;
    const has = length > 0;
    const openings = Math.floor(num("openings"));
    const studs = has
      ? Math.floor((length * 12) / Math.max(1, rule("frame_spacing_in"))) + 1
        + openings * rule("frame_studs_per_opening") + Math.floor(num("corners")) * rule("frame_studs_per_corner")
      : 0;
    const sheets = has && check("sheathing") ? Math.ceil((length * height * 1.1) / 32) : 0;
    return {
      numbers: { studs, sheets },
      summary: { es: `${studs} montantes · ${fmt(length * 3)} pies de solera`, en: `${studs} studs · ${fmt(length * 3)} ft of plate` },
      lines: lines(
        line(text("stud") === "2x6" ? "frame_stud_2x6" : "frame_stud_2x4", studs, {
          es: `Uno cada ${rule("frame_spacing_in")}" + ${rule("frame_studs_per_opening")} por abertura + ${rule("frame_studs_per_corner")} por esquina`,
          en: `One every ${rule("frame_spacing_in")}" + ${rule("frame_studs_per_opening")} per opening + ${rule("frame_studs_per_corner")} per corner`,
        }),
        line("frame_plate_ft", has ? length * 3 : 0, { es: "Una abajo y dos arriba", en: "One bottom, two top" }),
        line("frame_header_ft", has ? openings * 8 : 0, { es: "2 piezas de 4 pies por abertura", en: "2 pieces of 4 ft per opening" }),
        line("frame_sheathing", sheets, { es: `${fmt(length)} × ${fmt(height)} pies + 10% ÷ 32`, en: `${fmt(length)} × ${fmt(height)} ft + 10% ÷ 32` }),
        line("frame_nails_box", has ? Math.ceil(length / Math.max(1, rule("frame_wall_ft_per_nail_box"))) : 0, {
          es: `${rule("frame_wall_ft_per_nail_box")} pies por caja`, en: `${rule("frame_wall_ft_per_nail_box")} ft per box`,
        }),
        line("frame_labor_ft", length, { es: `${fmt(length)} pies`, en: `${fmt(length)} ft` }),
        line("frame_sheathing_labor_sqft", sheets > 0 ? length * height : 0, { es: `${fmt(length * height)} pies²`, en: `${fmt(length * height)} sq ft` }),
      ),
    };
  },
};

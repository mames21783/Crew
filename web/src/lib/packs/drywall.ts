import { ceilingGuess, ceilingOf, fmt, lines, round2, type Pack } from "./types.ts";

export const drywall: Pack = {
  id: "drywall",
  trade: "drywall",
  es: "Drywall",
  en: "Drywall",
  materials: {
    dw_sheet_4x8: { es: "Hoja de drywall 1/2\" (4×8)", en: "1/2\" drywall sheet (4×8)", kind: "material", cents: 1500 },
    dw_sheet_4x12: { es: "Hoja de drywall 1/2\" (4×12)", en: "1/2\" drywall sheet (4×12)", kind: "material", cents: 2100 },
    dw_mud_bucket: { es: "Masilla / compuesto (cubeta 4.5 gal)", en: "Joint compound (4.5 gal bucket)", kind: "material", cents: 2000 },
    dw_tape_roll: { es: "Cinta de papel (rollo 500 pies)", en: "Paper tape (500 ft roll)", kind: "material", cents: 700 },
    dw_screws_box: { es: "Tornillos para drywall (caja 5 lb)", en: "Drywall screws (5 lb box)", kind: "material", cents: 3000 },
    dw_corner_bead: { es: "Esquinero (8 pies)", en: "Corner bead (8 ft)", kind: "material", cents: 500 },
    dw_labor_hang_sqft: { es: "Colgar drywall (por pie²)", en: "Hang drywall (per sq ft)", kind: "labor", cents: 75 },
    dw_labor_finish_sqft: { es: "Encintar, enmasillar y lijar (por pie²)", en: "Tape, mud and sand (per sq ft)", kind: "labor", cents: 100 },
    dw_labor_texture_sqft: { es: "Textura (por pie²)", en: "Texture (per sq ft)", kind: "labor", cents: 50 },
  },
  settings: {
    dw_waste_percent: { es: "Drywall extra por cortes (%)", en: "Extra drywall for cuts (%)", value: 10 },
    dw_sqft_per_bucket: { es: "Pies² por cubeta de masilla", en: "Sq ft per bucket of compound", value: 450 },
    dw_sqft_per_tape_roll: { es: "Pies² por rollo de cinta", en: "Sq ft per roll of tape", value: 1300 },
    dw_sheets_per_screw_box: { es: "Hojas por caja de tornillos", en: "Sheets per box of screws", value: 40 },
    dw_door_sqft: { es: "Pies² de una puerta (drywall)", en: "Sq ft of a door (drywall)", value: 21 },
    dw_window_sqft: { es: "Pies² de una ventana (drywall)", en: "Sq ft of a window (drywall)", value: 15 },
  },
  sizes: [["length", "width"], ["wall_sqft"], ["ceiling_sqft"]],
  fields: [
    { id: "length", type: "number", value: null, placeholder: "12", es: "Largo del cuarto (pies)", en: "Room length (ft)" },
    { id: "width", type: "number", value: null, placeholder: "14", es: "Ancho del cuarto (pies)", en: "Room width (ft)" },
    { id: "height", type: "number", value: 8, es: "Alto de pared (pies)", en: "Wall height (ft)" },
    { id: "doors", type: "number", value: 1, es: "Puertas", en: "Doors" },
    { id: "windows", type: "number", value: 1, es: "Ventanas", en: "Windows" },
    { id: "rooms", type: "number", value: 1, es: "Cuántos cuartos iguales", en: "How many identical rooms" },
    { id: "wall_sqft", type: "number", value: null, es: "O escribe el área de las paredes de un cuarto (pies²)", en: "Or type the wall area of one room (sq ft)" },
    { id: "corners", type: "number", value: 0, es: "Esquinas de afuera", en: "Outside corners" },
    {
      id: "sheet", type: "choice", value: "4x8", es: "Tamaño de hoja", en: "Sheet size",
      options: [{ value: "4x8", es: "4×8", en: "4×8" }, { value: "4x12", es: "4×12", en: "4×12" }],
    },
    { id: "ceiling_sqft", type: "number", value: null, es: "Techo de un cuarto (pies²), si lo sabes", en: "Ceiling of one room (sq ft), if you know it", showWhen: { field: "ceiling", values: ["true"] } },
    { id: "ceiling", type: "check", value: false, es: "Incluir el techo", en: "Include the ceiling" },
    { id: "texture", type: "check", value: false, es: "Textura", en: "Texture" },
  ],
  compute: ({ num, text, check, rule, line }) => {
    const rooms = Math.max(1, Math.floor(num("rooms") || 1));
    const length = num("length");
    const width = num("width");
    const height = num("height");
    const openings = num("doors") * rule("dw_door_sqft") + num("windows") * rule("dw_window_sqft");
    const roomWalls = Math.max(0, 2 * (length + width) * height - openings);
    const wallArea = round2((num("wall_sqft") > 0 ? num("wall_sqft") : roomWalls) * rooms);
    const ceiling = check("ceiling") ? ceilingOf(num("ceiling_sqft"), length, width, num("wall_sqft"), num("height")) : { sqft: 0, guessed: false };
    const ceilingArea = round2(ceiling.sqft * rooms);
    const area = round2(wallArea + ceilingArea);
    const big = text("sheet") === "4x12";
    const sheetSqft = big ? 48 : 32;
    const sheets = area > 0 ? Math.ceil((area * (1 + rule("dw_waste_percent") / 100)) / sheetSqft) : 0;
    const buckets = area > 0 ? Math.ceil(area / Math.max(1, rule("dw_sqft_per_bucket"))) : 0;
    const tape = area > 0 ? Math.ceil(area / Math.max(1, rule("dw_sqft_per_tape_roll"))) : 0;
    const screwBoxes = sheets > 0 ? Math.ceil(sheets / Math.max(1, rule("dw_sheets_per_screw_box"))) : 0;
    const bead = area > 0 ? Math.floor(num("corners")) * Math.ceil((height || 8) / 8) * rooms : 0;

    return {
      numbers: { wallArea, ceilingArea, area, sheets, buckets, tape, screwBoxes, bead },
      assumed: ceiling.guessed ? [ceilingGuess(ceiling.sqft)] : [],
      summary: {
        es: `${fmt(area)} pies² · ${sheets} hojas de ${big ? "4×12" : "4×8"}`,
        en: `${fmt(area)} sq ft · ${sheets} sheets of ${big ? "4×12" : "4×8"}`,
      },
      lines: lines(
        line(big ? "dw_sheet_4x12" : "dw_sheet_4x8", sheets, {
          es: `${fmt(area)} pies² + ${rule("dw_waste_percent")}% ÷ ${sheetSqft} pies² por hoja`,
          en: `${fmt(area)} sq ft + ${rule("dw_waste_percent")}% ÷ ${sheetSqft} sq ft per sheet`,
        }),
        line("dw_mud_bucket", buckets, { es: `${rule("dw_sqft_per_bucket")} pies² por cubeta`, en: `${rule("dw_sqft_per_bucket")} sq ft per bucket` }),
        line("dw_tape_roll", tape, { es: `${rule("dw_sqft_per_tape_roll")} pies² por rollo`, en: `${rule("dw_sqft_per_tape_roll")} sq ft per roll` }),
        line("dw_screws_box", screwBoxes, { es: `${rule("dw_sheets_per_screw_box")} hojas por caja`, en: `${rule("dw_sheets_per_screw_box")} sheets per box` }),
        line("dw_corner_bead", bead, { es: "Por esquina, cada 8 pies de alto", en: "Per corner, per 8 ft of height" }),
        line("dw_labor_hang_sqft", area, check("ceiling")
          ? { es: `Paredes ${fmt(wallArea)} + techo ${fmt(ceilingArea)} pies²`, en: `Walls ${fmt(wallArea)} + ceiling ${fmt(ceilingArea)} sq ft` }
          : { es: `Paredes ${fmt(wallArea)} pies²`, en: `Walls ${fmt(wallArea)} sq ft` }),
        line("dw_labor_finish_sqft", area, { es: `${fmt(area)} pies²`, en: `${fmt(area)} sq ft` }),
        line("dw_labor_texture_sqft", check("texture") ? area : 0, { es: `${fmt(area)} pies²`, en: `${fmt(area)} sq ft` }),
      ),
    };
  },
};

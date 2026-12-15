import { fmt, lines, round2, type Pack } from "./types.ts";

export const painting: Pack = {
  id: "painting",
  trade: "painting",
  es: "Pintura",
  en: "Painting",
  materials: {
    paint_gallon: { es: "Pintura (galón)", en: "Paint (gallon)", kind: "material", cents: 4500 },
    primer_gallon: { es: "Primer / sellador (galón)", en: "Primer (gallon)", kind: "material", cents: 3000 },
    paint_tape: { es: "Cinta de pintor (rollo)", en: "Painter's tape (roll)", kind: "material", cents: 700 },
    paint_drop_cloth: { es: "Lona protectora", en: "Drop cloth", kind: "material", cents: 1200 },
    paint_roller: { es: "Rodillo (repuesto)", en: "Roller cover", kind: "material", cents: 800 },
    paint_patch: { es: "Masilla para resanar", en: "Patching compound", kind: "material", cents: 1000 },
    paint_labor_sqft: { es: "Pintura, mano de obra (por pie cuadrado)", en: "Painting labor (per sq ft)", kind: "labor", cents: 200 },
    paint_labor_prep: { es: "Preparación y limpieza (por cuarto)", en: "Prep and cleanup (per room)", kind: "labor", cents: 7500 },
  },
  settings: {
    paint_coverage_sqft: { es: "Pies² que cubre un galón de pintura", en: "Sq ft one gallon of paint covers", value: 350 },
    paint_coats: { es: "Manos de pintura", en: "Coats of paint", value: 2 },
    primer_coverage_sqft: { es: "Pies² que cubre un galón de primer", en: "Sq ft one gallon of primer covers", value: 300 },
    door_sqft: { es: "Pies² de una puerta", en: "Sq ft of a door", value: 21 },
    window_sqft: { es: "Pies² de una ventana", en: "Sq ft of a window", value: 15 },
  },
  fields: [
    { id: "length", type: "number", value: null, placeholder: "12", es: "Largo del cuarto (pies)", en: "Room length (ft)" },
    { id: "width", type: "number", value: null, placeholder: "14", es: "Ancho del cuarto (pies)", en: "Room width (ft)" },
    { id: "height", type: "number", value: 8, es: "Alto de pared (pies)", en: "Wall height (ft)" },
    { id: "doors", type: "number", value: 1, es: "Puertas", en: "Doors" },
    { id: "windows", type: "number", value: 1, es: "Ventanas", en: "Windows" },
    { id: "rooms", type: "number", value: 1, es: "Cuántos cuartos iguales", en: "How many identical rooms" },
    { id: "wall_sqft", type: "number", value: null, es: "O escribe el área de las paredes (pies²)", en: "Or type the wall area (sq ft)" },
    { id: "ceiling", type: "check", value: false, es: "Pintar el techo", en: "Paint the ceiling" },
    { id: "primer", type: "check", value: false, es: "Usar primer", en: "Use primer" },
  ],
  compute: ({ num, check, rule, line }) => {
    const rooms = Math.max(1, Math.floor(num("rooms") || 1));
    const length = num("length");
    const width = num("width");
    const perimeter = 2 * (length + width);
    const openings = num("doors") * rule("door_sqft") + num("windows") * rule("window_sqft");
    const roomWalls = Math.max(0, perimeter * num("height") - openings);
    const wallArea = round2((num("wall_sqft") > 0 ? num("wall_sqft") : roomWalls) * rooms);
    const ceilingArea = check("ceiling") ? round2(length * width * rooms) : 0;
    const paintArea = round2(wallArea + ceilingArea);
    const coats = Math.max(1, rule("paint_coats"));
    const coverage = Math.max(1, rule("paint_coverage_sqft"));
    const primerCoverage = Math.max(1, rule("primer_coverage_sqft"));
    const gallons = paintArea > 0 ? Math.ceil((paintArea * coats) / coverage) : 0;
    const primerGallons = check("primer") && paintArea > 0 ? Math.ceil(paintArea / primerCoverage) : 0;
    const edges = perimeter > 0 ? perimeter * rooms : Math.sqrt(paintArea) * 4;
    const tapeRolls = paintArea > 0 ? Math.max(1, Math.ceil(edges / 60)) : 0;
    const perRoom = paintArea > 0 ? rooms : 0;

    return {
      numbers: { wallArea, ceilingArea, paintArea, gallons, primerGallons },
      summary: {
        es: `${fmt(paintArea)} pies² · ${gallons} galones de pintura`,
        en: `${fmt(paintArea)} sq ft · ${gallons} gallons of paint`,
      },
      lines: lines(
        line("paint_gallon", gallons, {
          es: `${fmt(paintArea)} pies² × ${coats} manos ÷ ${coverage} pies² por galón`,
          en: `${fmt(paintArea)} sq ft × ${coats} coats ÷ ${coverage} sq ft per gallon`,
        }),
        line("primer_gallon", primerGallons, { es: `1 mano, ${primerCoverage} pies² por galón`, en: `1 coat, ${primerCoverage} sq ft per gallon` }),
        line("paint_tape", tapeRolls, { es: "1 rollo por cada 60 pies de orilla", en: "1 roll per 60 ft of edges" }),
        line("paint_drop_cloth", perRoom, { es: "1 por cuarto", en: "1 per room" }),
        line("paint_roller", gallons > 0 ? Math.max(1, Math.ceil(gallons / 2)) : 0, { es: "1 por cada 2 galones", en: "1 per 2 gallons" }),
        line("paint_patch", perRoom, { es: "1 por cuarto", en: "1 per room" }),
        line("paint_labor_sqft", paintArea, check("ceiling")
          ? { es: `Paredes ${fmt(wallArea)} + techo ${fmt(ceilingArea)} pies²`, en: `Walls ${fmt(wallArea)} + ceiling ${fmt(ceilingArea)} sq ft` }
          : { es: `Paredes ${fmt(wallArea)} pies²`, en: `Walls ${fmt(wallArea)} sq ft` }),
        line("paint_labor_prep", perRoom, { es: "Por cuarto", en: "Per room" }),
      ),
    };
  },
};

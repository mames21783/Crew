import { fmt, lines, round2, type Pack } from "./types.ts";

export const siding: Pack = {
  id: "siding",
  trade: "siding",
  es: "Siding",
  en: "Siding",
  materials: {
    side_vinyl_square: { es: "Siding de vinil (square)", en: "Vinyl siding (square)", kind: "material", cents: 17500 },
    side_fiber_square: { es: "Siding de fibrocemento (square)", en: "Fiber cement siding (square)", kind: "material", cents: 32500 },
    side_wrap_roll: { es: "Membrana / house wrap (rollo 9×150)", en: "House wrap (9×150 roll)", kind: "material", cents: 18000 },
    side_j_channel: { es: "J-channel (12.5 pies)", en: "J-channel (12.5 ft)", kind: "material", cents: 1000 },
    side_corner: { es: "Esquinero exterior (10 pies)", en: "Outside corner post (10 ft)", kind: "material", cents: 3000 },
    side_starter: { es: "Tira de arranque (12 pies)", en: "Starter strip (12 ft)", kind: "material", cents: 800 },
    side_nails_box: { es: "Clavos para siding (caja)", en: "Siding nails (box)", kind: "material", cents: 3500 },
    side_labor_square: { es: "Instalación de siding (por square)", en: "Siding installation (per square)", kind: "labor", cents: 30000 },
    side_removal_square: { es: "Quitar siding viejo (por square)", en: "Old siding removal (per square)", kind: "labor", cents: 12500 },
  },
  settings: {
    side_waste_percent: { es: "Siding extra por cortes (%)", en: "Extra siding for cuts (%)", value: 10 },
    side_window_sqft: { es: "Pies² de una ventana", en: "Sq ft of a window", value: 15 },
    side_door_sqft: { es: "Pies² de una puerta", en: "Sq ft of a door", value: 21 },
    side_squares_per_nail_box: { es: "Squares por caja de clavos", en: "Squares per box of nails", value: 10 },
  },
  fields: [
    { id: "perimeter_ft", type: "number", value: null, placeholder: "160", es: "Perímetro de la casa (pies)", en: "House perimeter (ft)" },
    { id: "wall_height", type: "number", value: 9, es: "Alto de las paredes (pies)", en: "Wall height (ft)" },
    { id: "gables_sqft", type: "number", value: 0, es: "Triángulos del techo / gables (pies²)", en: "Gables (sq ft)" },
    { id: "windows", type: "number", value: 0, es: "Ventanas", en: "Windows" },
    { id: "doors", type: "number", value: 0, es: "Puertas", en: "Doors" },
    { id: "corners", type: "number", value: 4, es: "Esquinas de afuera", en: "Outside corners" },
    {
      id: "material", type: "choice", value: "vinyl", es: "Material", en: "Material",
      options: [{ value: "vinyl", es: "Vinil", en: "Vinyl" }, { value: "fiber", es: "Fibrocemento", en: "Fiber cement" }],
    },
    { id: "remove_old", type: "check", value: false, es: "Quitar siding viejo", en: "Remove old siding" },
  ],
  compute: ({ num, text, check, rule, line }) => {
    const perimeter = num("perimeter_ft");
    const height = num("wall_height");
    const windows = Math.floor(num("windows"));
    const doors = Math.floor(num("doors"));
    const gross = perimeter * height + (perimeter > 0 ? num("gables_sqft") : 0);
    const openings = windows * rule("side_window_sqft") + doors * rule("side_door_sqft");
    const area = round2(Math.max(0, gross - openings));
    const has = area > 0;
    const squares = has ? Math.ceil((area * (1 + rule("side_waste_percent") / 100)) / 100) : 0;
    const wallSquares = round2(area / 100);
    const jFeet = windows * 16 + doors * 18;
    const corners = has ? Math.floor(num("corners")) * Math.ceil((height || 9) / 10) : 0;

    return {
      numbers: { area, squares },
      summary: { es: `${fmt(area)} pies² de pared · ${squares} squares`, en: `${fmt(area)} sq ft of wall · ${squares} squares` },
      lines: lines(
        line("side_removal_square", check("remove_old") ? wallSquares : 0, { es: `${fmt(wallSquares)} squares`, en: `${fmt(wallSquares)} squares` }),
        line(text("material") === "fiber" ? "side_fiber_square" : "side_vinyl_square", squares, {
          es: `${fmt(perimeter)} × ${fmt(height)} pies + gables − ventanas y puertas = ${fmt(area)} pies² + ${rule("side_waste_percent")}%`,
          en: `${fmt(perimeter)} × ${fmt(height)} ft + gables − windows and doors = ${fmt(area)} sq ft + ${rule("side_waste_percent")}%`,
        }),
        line("side_wrap_roll", has ? Math.ceil(gross / 1350) : 0, { es: "1,350 pies² por rollo", en: "1,350 sq ft per roll" }),
        line("side_j_channel", has && jFeet > 0 ? Math.ceil(jFeet / 12.5) : 0, { es: "16 pies por ventana, 18 por puerta", en: "16 ft per window, 18 per door" }),
        line("side_corner", corners, { es: "Por esquina, cada 10 pies de alto", en: "Per corner, per 10 ft of height" }),
        line("side_starter", has ? Math.ceil(perimeter / 12) : 0, { es: `${fmt(perimeter)} pies ÷ 12`, en: `${fmt(perimeter)} ft ÷ 12` }),
        line("side_nails_box", has ? Math.ceil(wallSquares / Math.max(1, rule("side_squares_per_nail_box"))) : 0, {
          es: `${rule("side_squares_per_nail_box")} squares por caja`, en: `${rule("side_squares_per_nail_box")} squares per box`,
        }),
        line("side_labor_square", wallSquares, { es: `${fmt(wallSquares)} squares`, en: `${fmt(wallSquares)} squares` }),
      ),
    };
  },
};

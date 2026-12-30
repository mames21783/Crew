import { fmt, lines, type Pack } from "./types.ts";

/** The crew that usually goes, by home size (bedrooms; 0.5 is one room or a few things). */
const CREW: Record<string, number> = { "0.5": 2, "1": 2, "2": 3, "3": 4, "4": 5, "5": 5 };
const HOURS_RULE: Record<string, string> = {
  "0.5": "move_hours_room", "1": "move_hours_1", "2": "move_hours_2", "3": "move_hours_3", "4": "move_hours_4", "5": "move_hours_5",
};

/** Hours are quoted by the half hour. */
const half = (n: number) => Math.ceil(n * 2) / 2;

/** Local moves: movers by the hour, the truck by the trip, and the usual extras. */
export const moving: Pack = {
  id: "moving",
  trade: "moving",
  es: "Mudanzas",
  en: "Moving",
  materials: {
    move_labor_hour: { es: "Mudanza (por persona, por hora)", en: "Moving labor (per mover, per hour)", kind: "labor", cents: 6000 },
    move_truck: { es: "Camión y gasolina (por viaje)", en: "Moving truck and fuel (per trip)", kind: "other", cents: 15000 },
    move_stairs: { es: "Escaleras en mudanza (por piso)", en: "Moving: stairs (per flight)", kind: "labor", cents: 6500 },
    move_heavy: { es: "Mueble muy pesado o grande (cargo extra)", en: "Very heavy or oversized item (extra fee)", kind: "labor", cents: 8000 },
    move_piano: { es: "Mover piano", en: "Piano moving", kind: "labor", cents: 44000 },
    move_pack_box: { es: "Empacar (por caja)", en: "Packing (per box)", kind: "labor", cents: 1200 },
    move_box: { es: "Caja, cinta y papel", en: "Box, tape and paper", kind: "material", cents: 500 },
  },
  settings: {
    move_hours_room: { es: "Horas de trabajo, un cuarto (todas las personas juntas)", en: "Labor hours, one room (all movers together)", value: 6 },
    move_hours_1: { es: "Horas de trabajo, estudio o 1 recámara", en: "Labor hours, studio or 1 bedroom", value: 9 },
    move_hours_2: { es: "Horas de trabajo, 2 recámaras", en: "Labor hours, 2 bedrooms", value: 18 },
    move_hours_3: { es: "Horas de trabajo, 3 recámaras", en: "Labor hours, 3 bedrooms", value: 26 },
    move_hours_4: { es: "Horas de trabajo, 4 recámaras", en: "Labor hours, 4 bedrooms", value: 40 },
    move_hours_5: { es: "Horas de trabajo, 5 o más recámaras", en: "Labor hours, 5 or more bedrooms", value: 48 },
    move_min_hours: { es: "Mínimo de horas por mudanza", en: "Minimum hours per move", value: 3 },
  },
  fields: [
    {
      id: "home", type: "choice", value: "0", es: "Tamaño de la casa", en: "Size of the home",
      options: [
        { value: "0", es: "Elige", en: "Choose" },
        { value: "0.5", es: "Un cuarto o pocas cosas", en: "One room or a few things" },
        { value: "1", es: "Estudio o 1 recámara", en: "Studio or 1 bedroom" },
        { value: "2", es: "2 recámaras", en: "2 bedrooms" },
        { value: "3", es: "3 recámaras", en: "3 bedrooms" },
        { value: "4", es: "4 recámaras", en: "4 bedrooms" },
        { value: "5", es: "5 o más recámaras", en: "5 or more bedrooms" },
      ],
    },
    { id: "movers", type: "number", value: 0, es: "Personas (0 = calcular)", en: "Movers (0 = work it out)" },
    { id: "hours", type: "number", value: 0, es: "Horas (0 = calcular)", en: "Hours (0 = work it out)" },
    { id: "trips", type: "number", value: 1, es: "Viajes de camión (0 = sin camión)", en: "Truck trips (0 = no truck)" },
    { id: "flights", type: "number", value: 0, es: "Pisos de escalera", en: "Flights of stairs" },
    { id: "boxes", type: "number", value: 0, es: "Cajas que vas a empacar", en: "Boxes you will pack" },
    { id: "heavy", type: "number", value: 0, es: "Muebles muy pesados o grandes", en: "Very heavy or oversized items" },
    { id: "pianos", type: "number", value: 0, es: "Pianos", en: "Pianos" },
  ],
  sizes: [["home"], ["hours"]],
  compute: ({ num, text, rule, line }) => {
    const n = (id: string) => Math.floor(num(id));
    const home = text("home");
    const crew = n("movers") || CREW[home] || 2;
    const work = HOURS_RULE[home] ? rule(HOURS_RULE[home]) : 0;
    const wanted = num("hours") || work / crew;
    const hours = wanted > 0 ? half(Math.max(rule("move_min_hours"), wanted)) : 0;
    const each = { es: "Por cada uno", en: "Each" };
    return {
      numbers: { crew, hours },
      summary: hours > 0
        ? { es: `${crew} ${crew === 1 ? "persona" : "personas"}, unas ${fmt(hours)} horas`, en: `${crew} ${crew === 1 ? "mover" : "movers"}, about ${fmt(hours)} hours` }
        : { es: "Solo los extras", en: "Extras only" },
      lines: lines(
        line("move_labor_hour", crew * hours, { es: `${crew} × ${fmt(hours)} h`, en: `${crew} × ${fmt(hours)} h` }),
        line("move_truck", hours > 0 ? n("trips") : 0, { es: "Por viaje", en: "Per trip" }),
        line("move_stairs", n("flights"), { es: "Por piso", en: "Per flight" }),
        line("move_heavy", n("heavy"), each),
        line("move_piano", n("pianos"), each),
        line("move_pack_box", n("boxes"), { es: "Por caja", en: "Per box" }),
        line("move_box", n("boxes"), { es: "Por caja", en: "Per box" }),
      ),
    };
  },
};

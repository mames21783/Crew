import { fmt, lines, round2, type Pack } from "./types.ts";

export const flooring: Pack = {
  id: "flooring",
  trade: "flooring",
  es: "Pisos",
  en: "Flooring",
  materials: {
    floor_vinyl_box: { es: "Piso de vinil (caja)", en: "Vinyl plank (box)", kind: "material", cents: 6000 },
    floor_laminate_box: { es: "Piso laminado (caja)", en: "Laminate (box)", kind: "material", cents: 5000 },
    floor_hardwood_box: { es: "Piso de madera (caja)", en: "Hardwood (box)", kind: "material", cents: 12000 },
    floor_carpet_sqft: { es: "Alfombra (pie²)", en: "Carpet (sq ft)", kind: "material", cents: 300 },
    floor_pad_sqft: { es: "Base para alfombra (pie²)", en: "Carpet pad (sq ft)", kind: "material", cents: 60 },
    floor_underlayment_roll: { es: "Underlayment (rollo 100 pies²)", en: "Underlayment (100 sq ft roll)", kind: "material", cents: 3000 },
    floor_baseboard_ft: { es: "Zoclo (pie lineal)", en: "Baseboard (linear ft)", kind: "material", cents: 150 },
    floor_transition: { es: "Moldura de transición", en: "Transition strip", kind: "material", cents: 2500 },
    floor_labor_sqft: { es: "Instalación de piso (por pie²)", en: "Floor installation (per sq ft)", kind: "labor", cents: 250 },
    floor_carpet_labor_sqft: { es: "Instalación de alfombra (por pie²)", en: "Carpet installation (per sq ft)", kind: "labor", cents: 100 },
    floor_removal_sqft: { es: "Quitar piso viejo (por pie²)", en: "Old floor removal (per sq ft)", kind: "labor", cents: 150 },
    floor_baseboard_labor_ft: { es: "Instalar zoclo (por pie lineal)", en: "Baseboard installation (per linear ft)", kind: "labor", cents: 200 },
  },
  settings: {
    floor_waste_percent: { es: "Piso extra por cortes (%)", en: "Extra flooring for cuts (%)", value: 10 },
    floor_sqft_per_box: { es: "Pies² por caja", en: "Sq ft per box", value: 20 },
  },
  fields: [
    {
      id: "material", type: "choice", value: "vinyl", es: "Material", en: "Material",
      options: [
        { value: "vinyl", es: "Vinil (LVP)", en: "Vinyl plank" },
        { value: "laminate", es: "Laminado", en: "Laminate" },
        { value: "hardwood", es: "Madera", en: "Hardwood" },
        { value: "carpet", es: "Alfombra", en: "Carpet" },
      ],
    },
    { id: "length", type: "number", value: null, placeholder: "12", es: "Largo del cuarto (pies)", en: "Room length (ft)" },
    { id: "width", type: "number", value: null, placeholder: "14", es: "Ancho del cuarto (pies)", en: "Room width (ft)" },
    { id: "rooms", type: "number", value: 1, es: "Cuántos cuartos iguales", en: "How many identical rooms" },
    { id: "area_sqft", type: "number", value: null, es: "O escribe el área total (pies²)", en: "Or type the total area (sq ft)" },
    { id: "transitions", type: "number", value: 0, es: "Transiciones (puertas a otro piso)", en: "Transitions (doorways to another floor)" },
    { id: "remove_old", type: "check", value: false, es: "Quitar piso viejo", en: "Remove old floor" },
    { id: "baseboard", type: "check", value: false, es: "Zoclo nuevo", en: "New baseboard" },
  ],
  compute: ({ num, text, check, rule, line }) => {
    const material = text("material");
    const rooms = Math.max(1, Math.floor(num("rooms") || 1));
    const length = num("length");
    const width = num("width");
    const typed = num("area_sqft") > 0;
    const area = round2(typed ? num("area_sqft") : length * width * rooms);
    const perimeter = round2(typed ? Math.sqrt(area) * 4 : 2 * (length + width) * rooms);
    const withWaste = area * (1 + rule("floor_waste_percent") / 100);
    const carpet = material === "carpet";
    const boxes = !carpet && area > 0 ? Math.ceil(withWaste / Math.max(1, rule("floor_sqft_per_box"))) : 0;
    const carpetSqft = carpet && area > 0 ? Math.ceil(withWaste) : 0;
    const boxKey = { vinyl: "floor_vinyl_box", laminate: "floor_laminate_box", hardwood: "floor_hardwood_box" }[material] ?? "floor_vinyl_box";
    const underlayment = (material === "laminate" || material === "hardwood") && area > 0 ? Math.ceil(area / 100) : 0;
    const base = check("baseboard") && area > 0 ? Math.ceil(perimeter * 1.1) : 0;

    return {
      numbers: { area, boxes, carpetSqft, underlayment, base },
      summary: carpet
        ? { es: `${fmt(area)} pies² · ${carpetSqft} pies² de alfombra`, en: `${fmt(area)} sq ft · ${carpetSqft} sq ft of carpet` }
        : { es: `${fmt(area)} pies² · ${boxes} cajas`, en: `${fmt(area)} sq ft · ${boxes} boxes` },
      lines: lines(
        line("floor_removal_sqft", check("remove_old") ? area : 0, { es: `${fmt(area)} pies²`, en: `${fmt(area)} sq ft` }),
        carpet ? null : line(boxKey, boxes, {
          es: `${fmt(area)} pies² + ${rule("floor_waste_percent")}% ÷ ${rule("floor_sqft_per_box")} pies² por caja`,
          en: `${fmt(area)} sq ft + ${rule("floor_waste_percent")}% ÷ ${rule("floor_sqft_per_box")} sq ft per box`,
        }),
        line("floor_carpet_sqft", carpetSqft, { es: `${fmt(area)} pies² + ${rule("floor_waste_percent")}%`, en: `${fmt(area)} sq ft + ${rule("floor_waste_percent")}%` }),
        line("floor_pad_sqft", carpetSqft, { es: "Igual que la alfombra", en: "Same as the carpet" }),
        line("floor_underlayment_roll", underlayment, { es: "100 pies² por rollo", en: "100 sq ft per roll" }),
        line("floor_transition", area > 0 ? Math.floor(num("transitions")) : 0, { es: "Por puerta", en: "Per doorway" }),
        line("floor_baseboard_ft", base, { es: `Perímetro ${fmt(perimeter)} pies + 10%`, en: `Perimeter ${fmt(perimeter)} ft + 10%` }),
        line(carpet ? "floor_carpet_labor_sqft" : "floor_labor_sqft", area, { es: `${fmt(area)} pies²`, en: `${fmt(area)} sq ft` }),
        line("floor_baseboard_labor_ft", check("baseboard") && area > 0 ? perimeter : 0, { es: `${fmt(perimeter)} pies`, en: `${fmt(perimeter)} ft` }),
      ),
    };
  },
};

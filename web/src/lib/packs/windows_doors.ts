import { lines, type Pack } from "./types.ts";

const UNITS = [
  ["window", "Ventanas", "Windows"],
  ["big_window", "Ventanas grandes", "Large windows"],
  ["ext_door", "Puertas exteriores", "Exterior doors"],
  ["int_door", "Puertas interiores", "Interior doors"],
  ["slider", "Puertas corredizas", "Sliding doors"],
] as const;

export const windowsDoors: Pack = {
  id: "windows_doors",
  trade: "windows_doors",
  es: "Ventanas y puertas",
  en: "Windows and doors",
  materials: {
    wd_window: { es: "Ventana (estándar)", en: "Window (standard)", kind: "material", cents: 35000 },
    wd_big_window: { es: "Ventana grande", en: "Large window", kind: "material", cents: 70000 },
    wd_ext_door: { es: "Puerta exterior", en: "Exterior door", kind: "material", cents: 50000 },
    wd_int_door: { es: "Puerta interior (con marco)", en: "Interior prehung door", kind: "material", cents: 15000 },
    wd_slider: { es: "Puerta corrediza", en: "Sliding door", kind: "material", cents: 100000 },
    wd_trim_set: { es: "Molduras (juego por abertura)", en: "Trim (set per opening)", kind: "material", cents: 3000 },
    wd_seal_kit: { es: "Espuma, cinta y sellador (por abertura)", en: "Foam, flashing tape and caulk (per opening)", kind: "material", cents: 1500 },
    wd_window_labor: { es: "Instalar ventana", en: "Window installation", kind: "labor", cents: 20000 },
    wd_big_window_labor: { es: "Instalar ventana grande", en: "Large window installation", kind: "labor", cents: 35000 },
    wd_ext_door_labor: { es: "Instalar puerta exterior", en: "Exterior door installation", kind: "labor", cents: 30000 },
    wd_int_door_labor: { es: "Instalar puerta interior", en: "Interior door installation", kind: "labor", cents: 12500 },
    wd_slider_labor: { es: "Instalar puerta corrediza", en: "Sliding door installation", kind: "labor", cents: 40000 },
    wd_removal: { es: "Quitar y tirar la vieja (por abertura)", en: "Remove and dispose of old (per opening)", kind: "labor", cents: 5000 },
  },
  settings: {},
  fields: [
    ...UNITS.map(([id, es, en]) => ({ id, type: "number" as const, value: 0, es, en })),
    { id: "trim", type: "check", value: true, es: "Molduras nuevas", en: "New trim" },
    { id: "remove_old", type: "check", value: true, es: "Quitar las viejas", en: "Remove the old ones" },
  ],
  compute: ({ num, check, line }) => {
    const counts = UNITS.map(([id]) => [id, Math.floor(num(id))] as const);
    const total = counts.reduce((n, [, c]) => n + c, 0);
    const each = { es: "Por pieza", en: "Each" };
    return {
      numbers: { total },
      summary: { es: `${total} aberturas`, en: `${total} openings` },
      lines: lines(
        line("wd_removal", check("remove_old") ? total : 0, { es: "Por abertura", en: "Per opening" }),
        ...counts.map(([id, c]) => line(`wd_${id}`, c, each)),
        line("wd_trim_set", check("trim") ? total : 0, { es: "Por abertura", en: "Per opening" }),
        line("wd_seal_kit", total, { es: "Por abertura", en: "Per opening" }),
        ...counts.map(([id, c]) => line(`wd_${id}_labor`, c, each)),
      ),
    };
  },
};

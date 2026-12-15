import { fmt, lines, type Pack } from "./types.ts";

export const junkRemoval: Pack = {
  id: "junk_removal",
  trade: "junk_removal",
  es: "Retiro de basura",
  en: "Junk removal",
  materials: {
    junk_load: { es: "Carga de camión completa (incluye basurero)", en: "Full truck load (dump fees included)", kind: "labor", cents: 60000 },
    junk_mattress: { es: "Colchón (cargo extra)", en: "Mattress (extra fee)", kind: "other", cents: 2500 },
    junk_appliance: { es: "Aparato con refrigerante (cargo extra)", en: "Appliance with refrigerant (extra fee)", kind: "other", cents: 4000 },
    junk_tire: { es: "Llanta (cargo extra)", en: "Tire (extra fee)", kind: "other", cents: 1000 },
    junk_stairs: { es: "Bajar por escaleras (por piso)", en: "Carry down stairs (per flight)", kind: "labor", cents: 2500 },
  },
  settings: {},
  fields: [
    {
      id: "load", type: "choice", value: "0", es: "Qué tanto del camión", en: "How much of the truck",
      options: [
        { value: "0", es: "Nada (solo artículos)", en: "None (items only)" },
        { value: "0.125", es: "1/8", en: "1/8" },
        { value: "0.25", es: "1/4", en: "1/4" },
        { value: "0.5", es: "1/2", en: "1/2" },
        { value: "0.75", es: "3/4", en: "3/4" },
        { value: "1", es: "Lleno", en: "Full" },
      ],
    },
    { id: "extra_loads", type: "number", value: 0, es: "Cargas completas adicionales", en: "Extra full loads" },
    { id: "mattresses", type: "number", value: 0, es: "Colchones", en: "Mattresses" },
    { id: "appliances", type: "number", value: 0, es: "Refris, A/C o congeladores", en: "Fridges, A/C or freezers" },
    { id: "tires", type: "number", value: 0, es: "Llantas", en: "Tires" },
    { id: "flights", type: "number", value: 0, es: "Pisos de escalera", en: "Flights of stairs" },
  ],
  compute: ({ num, text, line }) => {
    const loads = Number(text("load")) + Math.floor(num("extra_loads"));
    const items = Math.floor(num("mattresses")) + Math.floor(num("appliances")) + Math.floor(num("tires"));
    const any = loads > 0 || items > 0;
    return {
      numbers: { loads },
      summary: { es: `${fmt(loads)} carga(s) de camión`, en: `${fmt(loads)} truck load(s)` },
      lines: lines(
        line("junk_load", loads, { es: `${fmt(loads)} de carga`, en: `${fmt(loads)} of a load` }),
        line("junk_mattress", Math.floor(num("mattresses")), { es: "Por colchón", en: "Each" }),
        line("junk_appliance", Math.floor(num("appliances")), { es: "Por aparato", en: "Each" }),
        line("junk_tire", Math.floor(num("tires")), { es: "Por llanta", en: "Each" }),
        line("junk_stairs", any ? Math.floor(num("flights")) : 0, { es: "Por piso", en: "Per flight" }),
      ),
    };
  },
};

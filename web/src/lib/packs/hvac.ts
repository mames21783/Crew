import { flatRatePack } from "./flat.ts";

export const hvac = flatRatePack({
  id: "hvac", trade: "hvac", prefix: "hvac", es: "Aire y calefacción", en: "HVAC",
  hourly: 12000, serviceCall: 9500,
  jobs: [
    { id: "ac_tuneup", es: "Mantenimiento de A/C", en: "A/C tune-up", labor: 12000 },
    { id: "furnace_tuneup", es: "Mantenimiento de calefacción", en: "Furnace tune-up", labor: 12000 },
    { id: "refrigerant_lb", es: "Refrigerante (por libra)", en: "Refrigerant (per lb)", labor: 0, parts: { es: "Refrigerante (libra)", en: "Refrigerant (lb)", cents: 10000 } },
    { id: "capacitor", es: "Cambiar capacitor", en: "Capacitor replacement", labor: 15000, parts: { es: "Capacitor", en: "Capacitor", cents: 5000 } },
    { id: "thermostat", es: "Instalar termostato", en: "Thermostat install", labor: 15000, parts: { es: "Termostato", en: "Thermostat", cents: 15000 } },
    { id: "filter", es: "Cambiar filtro", en: "Filter change", labor: 2000, parts: { es: "Filtro", en: "Filter", cents: 2500 } },
    { id: "duct_cleaning", es: "Limpieza de ductos", en: "Duct cleaning", labor: 40000 },
    { id: "mini_split", es: "Instalar mini split", en: "Mini split install", labor: 150000, parts: { es: "Equipo mini split", en: "Mini split unit", cents: 180000 } },
    { id: "system", es: "Cambiar sistema completo", en: "Full system replacement", labor: 350000, parts: { es: "Equipo (A/C y calefacción)", en: "Equipment (A/C and furnace)", cents: 500000 } },
  ],
});

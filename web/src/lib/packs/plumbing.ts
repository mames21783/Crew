import { flatRatePack } from "./flat.ts";

export const plumbing = flatRatePack({
  id: "plumbing", trade: "plumbing", prefix: "plb", es: "Plomería", en: "Plumbing",
  hourly: 11000, serviceCall: 9500,
  jobs: [
    { id: "water_heater", es: "Instalar calentador de agua (40 gal)", en: "Water heater install (40 gal)", labor: 60000, parts: { es: "Calentador de agua 40 gal", en: "40 gal water heater", cents: 70000 } },
    { id: "toilet", es: "Cambiar inodoro", en: "Toilet replacement", labor: 20000, parts: { es: "Inodoro y cera", en: "Toilet and wax ring", cents: 25000 } },
    { id: "faucet", es: "Cambiar llave", en: "Faucet replacement", labor: 15000, parts: { es: "Llave", en: "Faucet", cents: 15000 } },
    { id: "disposal", es: "Instalar triturador de basura", en: "Garbage disposal install", labor: 17500, parts: { es: "Triturador", en: "Garbage disposal", cents: 15000 } },
    { id: "shower_valve", es: "Cambiar válvula de regadera", en: "Shower valve replacement", labor: 45000, parts: { es: "Válvula de regadera", en: "Shower valve", cents: 15000 } },
    { id: "drain", es: "Destapar drenaje", en: "Drain clearing", labor: 20000 },
    { id: "leak", es: "Reparar fuga", en: "Leak repair", labor: 25000, parts: { es: "Material de plomería", en: "Plumbing materials", cents: 3000 } },
  ],
});

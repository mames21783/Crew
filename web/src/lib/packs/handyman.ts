import { flatRatePack } from "./flat.ts";

export const handyman = flatRatePack({
  id: "handyman", trade: "handyman", prefix: "hdy", es: "Reparaciones generales", en: "Handyman",
  hourly: 7500, serviceCall: 7500,
  jobs: [
    { id: "drywall_patch", es: "Resanar hoyo en pared", en: "Drywall patch", labor: 15000, parts: { es: "Material para resanar", en: "Patch materials", cents: 2000 } },
    { id: "tv_mount", es: "Colgar TV", en: "TV mounting", labor: 15000, parts: { es: "Soporte para TV", en: "TV mount", cents: 5000 } },
    { id: "furniture", es: "Armar mueble", en: "Furniture assembly", labor: 10000 },
    { id: "door_adjust", es: "Ajustar puerta", en: "Door adjustment", labor: 9000 },
    { id: "caulk", es: "Recalafatear tina o regadera", en: "Re-caulk tub or shower", labor: 12000, parts: { es: "Silicón", en: "Caulk", cents: 1500 } },
    { id: "shelf", es: "Instalar repisa", en: "Shelf install", labor: 9000 },
    { id: "pictures", es: "Colgar cuadros o espejos (hasta 5)", en: "Hang pictures or mirrors (up to 5)", labor: 9000 },
  ],
});

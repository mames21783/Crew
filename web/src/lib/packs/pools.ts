import { flatRatePack } from "./flat.ts";

export const pools = flatRatePack({
  id: "pools", trade: "pools", prefix: "pool", es: "Albercas", en: "Pools",
  hourly: 7500, serviceCall: 7500,
  jobs: [
    { id: "weekly", es: "Servicio semanal (por visita)", en: "Weekly service (per visit)", labor: 4000, parts: { es: "Químicos (por visita)", en: "Chemicals (per visit)", cents: 1500 } },
    { id: "opening", es: "Abrir alberca", en: "Pool opening", labor: 25000, parts: { es: "Químicos de arranque", en: "Startup chemicals", cents: 6000 } },
    { id: "closing", es: "Cerrar alberca", en: "Pool closing", labor: 25000, parts: { es: "Químicos para invierno", en: "Winterizing chemicals", cents: 5000 } },
    { id: "green", es: "Limpieza de agua verde", en: "Green pool cleanup", labor: 40000, parts: { es: "Químicos de choque", en: "Shock chemicals", cents: 10000 } },
    { id: "filter", es: "Limpiar filtro", en: "Filter cleaning", labor: 12500 },
    { id: "salt_bag", es: "Sal (bolsa 40 lb)", en: "Salt (40 lb bag)", labor: 0, parts: { es: "Sal para alberca (bolsa 40 lb)", en: "Pool salt (40 lb bag)", cents: 1000 } },
    { id: "pump", es: "Cambiar bomba", en: "Pump replacement", labor: 30000, parts: { es: "Bomba", en: "Pump", cents: 60000 } },
  ],
});

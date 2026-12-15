import { flatRatePack } from "./flat.ts";

export const irrigation = flatRatePack({
  id: "irrigation", trade: "irrigation", prefix: "irr", es: "Riego", en: "Irrigation",
  hourly: 8500, serviceCall: 7500,
  jobs: [
    { id: "zone", es: "Instalar zona de riego", en: "Sprinkler zone install", labor: 45000, parts: { es: "Materiales por zona (aspersores, válvula, tubo)", en: "Zone materials (heads, valve, pipe)", cents: 13000 } },
    { id: "controller", es: "Instalar controlador", en: "Controller install", labor: 15000, parts: { es: "Controlador", en: "Controller", cents: 20000 } },
    { id: "head", es: "Cambiar aspersor", en: "Sprinkler head replacement", labor: 4000, parts: { es: "Aspersor", en: "Sprinkler head", cents: 800 } },
    { id: "valve", es: "Reparar válvula", en: "Valve repair", labor: 12000, parts: { es: "Válvula", en: "Valve", cents: 3500 } },
    { id: "startup", es: "Arrancar el sistema", en: "Spring startup", labor: 9000 },
    { id: "winterize", es: "Cerrar el sistema (soplar)", en: "Winterize (blowout)", labor: 9000 },
    { id: "backflow", es: "Prueba de backflow", en: "Backflow test", labor: 10000 },
  ],
});

import { flatRatePack } from "./flat.ts";

export const electrical = flatRatePack({
  id: "electrical", trade: "electrical", prefix: "elc", es: "Electricidad", en: "Electrical",
  hourly: 10000, serviceCall: 9500,
  jobs: [
    { id: "outlet", es: "Instalar contacto o apagador", en: "Outlet or switch install", labor: 10000, parts: { es: "Contacto o apagador", en: "Outlet or switch", cents: 1500 } },
    { id: "gfci", es: "Instalar contacto GFCI", en: "GFCI outlet install", labor: 12000, parts: { es: "Contacto GFCI", en: "GFCI outlet", cents: 2500 } },
    { id: "fixture", es: "Instalar lámpara", en: "Light fixture install", labor: 12500 },
    { id: "fan", es: "Instalar ventilador de techo", en: "Ceiling fan install", labor: 20000, parts: { es: "Caja para ventilador", en: "Fan-rated box", cents: 2500 } },
    { id: "smoke", es: "Detector de humo", en: "Smoke detector", labor: 6000, parts: { es: "Detector de humo", en: "Smoke detector", cents: 3500 } },
    { id: "circuit", es: "Circuito nuevo", en: "New circuit", labor: 35000, parts: { es: "Breaker, cable y caja", en: "Breaker, wire and box", cents: 10000 } },
    { id: "ev_charger", es: "Cargador para carro eléctrico", en: "EV charger install", labor: 60000, parts: { es: "Circuito de 240 V", en: "240 V circuit materials", cents: 50000 } },
    { id: "panel", es: "Cambio de panel (200 A)", en: "Panel upgrade (200 A)", labor: 180000, parts: { es: "Panel y breakers", en: "Panel and breakers", cents: 120000 } },
  ],
});

import { fmt, lines, round2, type Pack } from "./types.ts";

export const demolition: Pack = {
  id: "demolition",
  trade: "demolition",
  es: "Demolición",
  en: "Demolition",
  materials: {
    demo_labor_sqft: { es: "Demolición (por pie²)", en: "Demolition (per sq ft)", kind: "labor", cents: 400 },
    demo_dumpster: { es: "Contenedor de 20 yardas", en: "20-yard dumpster", kind: "other", cents: 50000 },
    demo_permit: { es: "Permiso de demolición", en: "Demolition permit", kind: "other", cents: 15000 },
    demo_protection: { es: "Protección de pisos y polvo", en: "Floor and dust protection", kind: "material", cents: 7500 },
  },
  settings: {
    demo_yards_per_100_sqft: { es: "Yardas de escombro por cada 100 pies²", en: "Yards of debris per 100 sq ft", value: 2 },
    demo_yards_per_dumpster: { es: "Yardas por contenedor", en: "Yards per dumpster", value: 20 },
  },
  fields: [
    { id: "area_sqft", type: "number", value: null, placeholder: "200", es: "Área a demoler (pies²)", en: "Area to demolish (sq ft)" },
    {
      id: "kind", type: "choice", value: "interior", es: "Trabajo", en: "Job",
      options: [
        { value: "interior", es: "Interior (paredes, pisos, gabinetes)", en: "Interior (walls, floors, cabinets)" },
        { value: "heavy", es: "Pesado (concreto, ladrillo)", en: "Heavy (concrete, brick)" },
        { value: "outdoor", es: "Exterior (deck, cobertizo)", en: "Outdoor (deck, shed)" },
      ],
    },
    { id: "protection", type: "check", value: true, es: "Proteger pisos y polvo", en: "Protect floors and dust" },
    { id: "permit", type: "check", value: false, es: "Permiso", en: "Permit" },
  ],
  compute: ({ num, text, check, rule, line }) => {
    const area = num("area_sqft");
    const has = area > 0;
    // Heavy material fills a dumpster's weight limit before its volume.
    const factor = text("kind") === "heavy" ? 2 : 1;
    const yards = round2((area / 100) * rule("demo_yards_per_100_sqft") * factor);
    const dumpsters = has ? Math.ceil(yards / Math.max(1, rule("demo_yards_per_dumpster"))) : 0;
    return {
      numbers: { yards, dumpsters },
      summary: { es: `${fmt(yards)} yardas de escombro · ${dumpsters} contenedor(es)`, en: `${fmt(yards)} yards of debris · ${dumpsters} dumpster(s)` },
      lines: lines(
        line("demo_protection", has && check("protection") && text("kind") === "interior" ? 1 : 0, { es: "1 trabajo", en: "1 job" }),
        line("demo_dumpster", dumpsters, {
          es: `${fmt(area)} pies² × ${rule("demo_yards_per_100_sqft")} yd por 100 pies²${factor > 1 ? " × 2 (pesado)" : ""} ÷ ${rule("demo_yards_per_dumpster")}`,
          en: `${fmt(area)} sq ft × ${rule("demo_yards_per_100_sqft")} yd per 100 sq ft${factor > 1 ? " × 2 (heavy)" : ""} ÷ ${rule("demo_yards_per_dumpster")}`,
        }),
        line("demo_permit", has && check("permit") ? 1 : 0, { es: "1 permiso", en: "1 permit" }),
        line("demo_labor_sqft", area, { es: `${fmt(area)} pies²`, en: `${fmt(area)} sq ft` }),
      ),
    };
  },
};

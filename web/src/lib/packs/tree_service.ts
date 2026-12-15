import { lines, type Pack } from "./types.ts";

export const treeService: Pack = {
  id: "tree_service",
  trade: "tree_service",
  es: "Árboles",
  en: "Tree service",
  materials: {
    tree_remove_small: { es: "Cortar árbol chico (menos de 30 pies)", en: "Small tree removal (under 30 ft)", kind: "labor", cents: 30000 },
    tree_remove_medium: { es: "Cortar árbol mediano (30–60 pies)", en: "Medium tree removal (30–60 ft)", kind: "labor", cents: 80000 },
    tree_remove_large: { es: "Cortar árbol grande (más de 60 pies)", en: "Large tree removal (over 60 ft)", kind: "labor", cents: 150000 },
    tree_trim_small: { es: "Podar árbol chico", en: "Small tree trim", kind: "labor", cents: 15000 },
    tree_trim_medium: { es: "Podar árbol mediano", en: "Medium tree trim", kind: "labor", cents: 40000 },
    tree_trim_large: { es: "Podar árbol grande", en: "Large tree trim", kind: "labor", cents: 80000 },
    tree_stump_inch: { es: "Moler tocón (por pulgada de ancho)", en: "Stump grinding (per inch across)", kind: "labor", cents: 400 },
    tree_haul: { es: "Llevarse ramas y madera (por árbol)", en: "Haul away branches and wood (per tree)", kind: "labor", cents: 10000 },
  },
  settings: {},
  fields: [
    { id: "remove_small", type: "number", value: 0, es: "Cortar: chicos", en: "Remove: small" },
    { id: "remove_medium", type: "number", value: 0, es: "Cortar: medianos", en: "Remove: medium" },
    { id: "remove_large", type: "number", value: 0, es: "Cortar: grandes", en: "Remove: large" },
    { id: "trim_small", type: "number", value: 0, es: "Podar: chicos", en: "Trim: small" },
    { id: "trim_medium", type: "number", value: 0, es: "Podar: medianos", en: "Trim: medium" },
    { id: "trim_large", type: "number", value: 0, es: "Podar: grandes", en: "Trim: large" },
    { id: "stump_inches", type: "number", value: 0, es: "Tocones: pulgadas en total", en: "Stumps: total inches across" },
    { id: "haul", type: "check", value: true, es: "Llevarse la madera", en: "Haul the wood away" },
  ],
  compute: ({ num, check, line }) => {
    const n = (id: string) => Math.floor(num(id));
    const removed = n("remove_small") + n("remove_medium") + n("remove_large");
    return {
      numbers: { removed },
      summary: { es: `${removed} árbol(es) a cortar`, en: `${removed} tree(s) to remove` },
      lines: lines(
        line("tree_remove_small", n("remove_small"), { es: "Por árbol", en: "Each" }),
        line("tree_remove_medium", n("remove_medium"), { es: "Por árbol", en: "Each" }),
        line("tree_remove_large", n("remove_large"), { es: "Por árbol", en: "Each" }),
        line("tree_trim_small", n("trim_small"), { es: "Por árbol", en: "Each" }),
        line("tree_trim_medium", n("trim_medium"), { es: "Por árbol", en: "Each" }),
        line("tree_trim_large", n("trim_large"), { es: "Por árbol", en: "Each" }),
        line("tree_stump_inch", n("stump_inches"), { es: "Suma de lo ancho de cada tocón", en: "Total width of all stumps" }),
        line("tree_haul", check("haul") ? removed : 0, { es: "Por árbol cortado", en: "Per tree removed" }),
      ),
    };
  },
};

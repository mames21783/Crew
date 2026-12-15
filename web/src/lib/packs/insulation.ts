import { fmt, lines, type Pack } from "./types.ts";

export const insulation: Pack = {
  id: "insulation",
  trade: "insulation",
  es: "Aislamiento",
  en: "Insulation",
  materials: {
    ins_blown_bag: { es: "Aislamiento soplado (bolsa)", en: "Blown-in insulation (bag)", kind: "material", cents: 4000 },
    ins_batt_bag: { es: "Rollos de aislamiento (paquete)", en: "Insulation batts (bag)", kind: "material", cents: 5000 },
    ins_baffle: { es: "Deflector de ventilación", en: "Rafter vent baffle", kind: "material", cents: 200 },
    ins_blown_labor_sqft: { es: "Soplar aislamiento (por pie²)", en: "Blow in insulation (per sq ft)", kind: "labor", cents: 75 },
    ins_batt_labor_sqft: { es: "Poner rollos (por pie²)", en: "Install batts (per sq ft)", kind: "labor", cents: 60 },
    ins_removal_sqft: { es: "Quitar aislamiento viejo (por pie²)", en: "Old insulation removal (per sq ft)", kind: "labor", cents: 125 },
  },
  settings: {
    ins_blown_bags_per_1000: { es: "Bolsas de soplado por cada 1,000 pies²", en: "Blown-in bags per 1,000 sq ft", value: 30 },
    ins_sqft_per_batt_bag: { es: "Pies² por paquete de rollos", en: "Sq ft per bag of batts", value: 40 },
  },
  fields: [
    { id: "area_sqft", type: "number", value: null, placeholder: "1200", es: "Área (pies²)", en: "Area (sq ft)" },
    {
      id: "kind", type: "choice", value: "blown", es: "Tipo", en: "Kind",
      options: [
        { value: "blown", es: "Soplado en el ático", en: "Blown-in attic" },
        { value: "batts", es: "Rollos (ático o paredes)", en: "Batts (attic or walls)" },
      ],
    },
    { id: "baffles", type: "number", value: 0, es: "Deflectores", en: "Vent baffles" },
    { id: "remove_old", type: "check", value: false, es: "Quitar el viejo", en: "Remove old insulation" },
  ],
  compute: ({ num, text, check, rule, line }) => {
    const area = num("area_sqft");
    const has = area > 0;
    const blown = text("kind") !== "batts";
    const bags = !has ? 0 : blown
      ? Math.ceil((area / 1000) * rule("ins_blown_bags_per_1000"))
      : Math.ceil(area / Math.max(1, rule("ins_sqft_per_batt_bag")));
    const sq = { es: `${fmt(area)} pies²`, en: `${fmt(area)} sq ft` };
    return {
      numbers: { bags },
      summary: { es: `${fmt(area)} pies² · ${bags} bolsas`, en: `${fmt(area)} sq ft · ${bags} bags` },
      lines: lines(
        line("ins_removal_sqft", check("remove_old") ? area : 0, sq),
        line(blown ? "ins_blown_bag" : "ins_batt_bag", bags, blown
          ? { es: `${rule("ins_blown_bags_per_1000")} bolsas por cada 1,000 pies²`, en: `${rule("ins_blown_bags_per_1000")} bags per 1,000 sq ft` }
          : { es: `${rule("ins_sqft_per_batt_bag")} pies² por paquete`, en: `${rule("ins_sqft_per_batt_bag")} sq ft per bag` }),
        line("ins_baffle", has ? Math.floor(num("baffles")) : 0, { es: "Por espacio entre vigas", en: "Per rafter bay" }),
        line(blown ? "ins_blown_labor_sqft" : "ins_batt_labor_sqft", area, sq),
      ),
    };
  },
};

import { fmt, lines, type Pack } from "./types.ts";

/** Hours are quoted by the half hour. */
const half = (n: number) => (n > 0 ? Math.ceil(n * 2) / 2 : 0);

export const cleaning: Pack = {
  id: "cleaning",
  trade: "cleaning",
  es: "Limpieza",
  en: "Cleaning",
  materials: {
    clean_labor_hour: { es: "Limpieza (por hora de trabajo)", en: "Cleaning (per labor hour)", kind: "labor", cents: 4000 },
    clean_oven: { es: "Limpieza de horno", en: "Oven cleaning", kind: "labor", cents: 3500 },
    clean_fridge: { es: "Limpieza de refrigerador por dentro", en: "Inside fridge cleaning", kind: "labor", cents: 3500 },
    clean_cabinets: { es: "Gabinetes por dentro", en: "Inside cabinets", kind: "labor", cents: 4000 },
    clean_window: { es: "Ventana por dentro y fuera", en: "Window, inside and out", kind: "labor", cents: 800 },
    clean_laundry_load: { es: "Lavar y doblar ropa (por carga)", en: "Wash and fold laundry (per load)", kind: "labor", cents: 1500 },
    clean_supplies: { es: "Productos y materiales de limpieza", en: "Cleaning supplies", kind: "material", cents: 1000 },
  },
  settings: {
    clean_sqft_per_hour: { es: "Pies² que limpia una persona en una hora (limpieza general)", en: "Sq ft one person cleans per hour (standard clean)", value: 500 },
    clean_hours_per_bath: { es: "Horas extra por baño", en: "Extra hours per bathroom", value: 0.5 },
    clean_deep_factor: { es: "Limpieza profunda: veces más tiempo", en: "Deep clean: times as long", value: 1.5 },
    clean_move_factor: { es: "Limpieza de mudanza: veces más tiempo", en: "Move-out clean: times as long", value: 2 },
    clean_min_hours: { es: "Mínimo de horas por visita", en: "Minimum hours per visit", value: 2 },
  },
  fields: [
    {
      id: "job", type: "choice", value: "standard", es: "Tipo de limpieza", en: "Kind of cleaning",
      options: [
        { value: "standard", es: "General", en: "Standard" },
        { value: "deep", es: "Profunda", en: "Deep" },
        { value: "move", es: "Mudanza (casa vacía)", en: "Move-in / move-out" },
      ],
    },
    { id: "sqft", type: "number", value: null, placeholder: "1800", es: "Tamaño de la casa (pies²)", en: "Home size (sq ft)" },
    { id: "bathrooms", type: "number", value: 2, es: "Baños", en: "Bathrooms" },
    { id: "crew", type: "number", value: 2, es: "Personas en el equipo", en: "People on the crew" },
    { id: "visits", type: "number", value: 1, es: "Visitas", en: "Visits" },
    { id: "windows", type: "number", value: 0, es: "Ventanas por dentro y fuera", en: "Windows inside and out" },
    { id: "laundry", type: "number", value: 0, es: "Cargas de ropa", en: "Laundry loads" },
    { id: "oven", type: "check", value: false, es: "Horno", en: "Oven" },
    { id: "fridge", type: "check", value: false, es: "Refrigerador", en: "Fridge" },
    { id: "cabinets", type: "check", value: false, es: "Gabinetes por dentro", en: "Inside cabinets" },
  ],
  compute: ({ num, text, check, rule, line }) => {
    const job = text("job");
    const sqft = num("sqft");
    const baths = num("bathrooms");
    const factor = job === "deep" ? rule("clean_deep_factor") : job === "move" ? rule("clean_move_factor") : 1;
    const base = sqft > 0 ? sqft / Math.max(1, rule("clean_sqft_per_hour")) + baths * rule("clean_hours_per_bath") : 0;
    const hoursPerVisit = base > 0 ? half(Math.max(rule("clean_min_hours"), base * factor)) : 0;
    const visits = Math.max(1, Math.floor(num("visits") || 1));
    const hours = hoursPerVisit * visits;
    const crew = Math.max(1, Math.floor(num("crew") || 1));
    const onSite = half(hoursPerVisit / crew);
    const any = sqft > 0;
    const per = (n: number) => (any ? n * visits : 0);

    return {
      numbers: { hoursPerVisit, hours, onSite },
      summary: {
        es: `${fmt(hoursPerVisit)} horas de trabajo por visita · unas ${fmt(onSite)} h en la casa con ${crew} ${crew === 1 ? "persona" : "personas"}`,
        en: `${fmt(hoursPerVisit)} labor hours per visit · about ${fmt(onSite)} h on site with ${crew} ${crew === 1 ? "person" : "people"}`,
      },
      lines: lines(
        line("clean_labor_hour", hours, {
          es: `${fmt(sqft)} pies² ÷ ${rule("clean_sqft_per_hour")} + ${fmt(baths)} baños × ${rule("clean_hours_per_bath")} h${factor !== 1 ? ` × ${factor}` : ""}${visits > 1 ? `, ${visits} visitas` : ""}`,
          en: `${fmt(sqft)} sq ft ÷ ${rule("clean_sqft_per_hour")} + ${fmt(baths)} baths × ${rule("clean_hours_per_bath")} h${factor !== 1 ? ` × ${factor}` : ""}${visits > 1 ? `, ${visits} visits` : ""}`,
        }),
        line("clean_oven", check("oven") ? per(1) : 0, { es: "Por visita", en: "Per visit" }),
        line("clean_fridge", check("fridge") ? per(1) : 0, { es: "Por visita", en: "Per visit" }),
        line("clean_cabinets", check("cabinets") ? per(1) : 0, { es: "Por visita", en: "Per visit" }),
        line("clean_window", per(Math.floor(num("windows"))), { es: "Por ventana", en: "Per window" }),
        line("clean_laundry_load", per(Math.floor(num("laundry"))), { es: "Por carga", en: "Per load" }),
        line("clean_supplies", per(1), { es: "Por visita", en: "Per visit" }),
      ),
    };
  },
};

// The kinds of work a business can do, and ready-made estimate lines for each.
// Prices are left empty on purpose: every business sets its own.
// "es" is what the owner sees; "en" is what an English-speaking customer sees.

export const TRADES = ["landscaping", "cleaning", "painting", "construction", "fencing", "other"] as const;
export type TradeKey = (typeof TRADES)[number];

export type LineTemplate = {
  es: string;
  en: string;
  kind: "labor" | "material" | "other";
};

const t = (es: string, en: string, kind: LineTemplate["kind"] = "labor"): LineTemplate => ({ es, en, kind });

export const LINE_TEMPLATES: Record<TradeKey, LineTemplate[]> = {
  landscaping: [
    t("Cortar el pasto y orillar", "Lawn mowing and edging"),
    t("Limpieza de hojas", "Leaf cleanup"),
    t("Podar arbustos", "Shrub trimming"),
    t("Mulch (por yarda)", "Mulch (per yard)", "material"),
    t("Aireación del pasto", "Core aeration"),
    t("Sembrar pasto", "Overseeding"),
  ],
  cleaning: [
    t("Limpieza general de casa", "Standard house cleaning"),
    t("Limpieza profunda", "Deep cleaning"),
    t("Limpieza de mudanza", "Move-in / move-out cleaning"),
    t("Limpieza de ventanas", "Window cleaning"),
    t("Limpieza de horno y refrigerador", "Oven and fridge cleaning"),
  ],
  painting: [
    t("Pintura interior (por pie cuadrado)", "Interior painting (per sq ft)"),
    t("Pintura exterior (por pie cuadrado)", "Exterior painting (per sq ft)"),
    t("Preparación: tapar, lijar y proteger", "Prep: masking, sanding and protection"),
    t("Resanar paredes", "Drywall patching"),
    t("Pintura (por galón)", "Paint (per gallon)", "material"),
    t("Primer / sellador (por galón)", "Primer (per gallon)", "material"),
  ],
  construction: [
    t("Mano de obra (por hora)", "Labor (per hour)"),
    t("Demolición y retiro de escombro", "Demolition and debris removal"),
    t("Estructura (framing)", "Framing"),
    t("Materiales", "Materials", "material"),
    t("Contenedor de basura", "Dumpster rental", "other"),
    t("Permiso de construcción", "Building permit", "other"),
  ],
  fencing: [
    t("Instalación de cerca (por pie lineal)", "Fence installation (per linear ft)"),
    t("Panel de cerca", "Fence panel", "material"),
    t("Poste", "Fence post", "material"),
    t("Concreto (por bolsa)", "Concrete (per bag)", "material"),
    t("Puerta de cerca", "Gate", "material"),
    t("Herrajes de puerta", "Gate hardware", "material"),
    t("Quitar cerca vieja (por pie lineal)", "Old fence removal (per linear ft)"),
  ],
  other: [
    t("Mano de obra", "Labor"),
    t("Materiales", "Materials", "material"),
  ],
};

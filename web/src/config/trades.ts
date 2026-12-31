// The kinds of work a business can do, and ready-made estimate lines for each.
// Prices are left empty on purpose: every business sets its own.
// "es" is what the owner sees; "en" is what an English-speaking customer sees.
//
// Trades are listed roughly by how common they are among the crews Cuadrix is
// for. This order decides an owner's main trade (inTradeOrder); on screen the
// list always reads A to Z (tradesByName). To add a trade: add it to TRADE_INFO,
// LINE_TEMPLATES and tell-me.ts, and draw it in trade-icons.ts.
// No database change is needed.

import { TRADE_ICONS } from "./trade-icons.ts";

export type Words = { es: string; en: string };

export const TRADE_INFO = {
  landscaping: { es: "Jardinería", en: "Landscaping", icon: TRADE_ICONS.landscaping },
  cleaning: { es: "Limpieza", en: "Cleaning", icon: TRADE_ICONS.cleaning },
  construction: { es: "Construcción y remodelación", en: "Construction and remodeling", icon: TRADE_ICONS.construction },
  painting: { es: "Pintura", en: "Painting", icon: TRADE_ICONS.painting },
  concrete: { es: "Concreto", en: "Concrete", icon: TRADE_ICONS.concrete },
  drywall: { es: "Drywall (tablaroca)", en: "Drywall", icon: TRADE_ICONS.drywall },
  roofing: { es: "Techos", en: "Roofing", icon: TRADE_ICONS.roofing },
  fencing: { es: "Cercas", en: "Fencing", icon: TRADE_ICONS.fencing },
  pavers: { es: "Adoquines y muros", en: "Pavers and retaining walls", icon: TRADE_ICONS.pavers },
  flooring: { es: "Pisos", en: "Flooring", icon: TRADE_ICONS.flooring },
  tile: { es: "Azulejo", en: "Tile", icon: TRADE_ICONS.tile },
  decks: { es: "Decks", en: "Decks", icon: TRADE_ICONS.decks },
  siding: { es: "Siding", en: "Siding", icon: TRADE_ICONS.siding },
  gutters: { es: "Canaletas", en: "Gutters", icon: TRADE_ICONS.gutters },
  framing: { es: "Estructura (framing)", en: "Framing", icon: TRADE_ICONS.framing },
  moving: { es: "Mudanzas", en: "Moving company", icon: TRADE_ICONS.moving },
  demolition: { es: "Demolición", en: "Demolition", icon: TRADE_ICONS.demolition },
  junk_removal: { es: "Retiro de basura", en: "Junk removal", icon: TRADE_ICONS.junk_removal },
  pressure_washing: { es: "Lavado a presión", en: "Pressure washing", icon: TRADE_ICONS.pressure_washing },
  tree_service: { es: "Árboles", en: "Tree service", icon: TRADE_ICONS.tree_service },
  masonry: { es: "Albañilería y estuco", en: "Masonry and stucco", icon: TRADE_ICONS.masonry },
  insulation: { es: "Aislamiento", en: "Insulation", icon: TRADE_ICONS.insulation },
  windows_doors: { es: "Ventanas y puertas", en: "Windows and doors", icon: TRADE_ICONS.windows_doors },
  plumbing: { es: "Plomería", en: "Plumbing", icon: TRADE_ICONS.plumbing },
  electrical: { es: "Electricidad", en: "Electrical", icon: TRADE_ICONS.electrical },
  hvac: { es: "Aire acondicionado y calefacción", en: "HVAC", icon: TRADE_ICONS.hvac },
  pools: { es: "Albercas", en: "Pools", icon: TRADE_ICONS.pools },
  irrigation: { es: "Riego", en: "Irrigation", icon: TRADE_ICONS.irrigation },
  handyman: { es: "Reparaciones generales", en: "Handyman", icon: TRADE_ICONS.handyman },
  other: { es: "Otro", en: "Other", icon: TRADE_ICONS.other },
} as const satisfies Record<string, Words & { icon: readonly string[] }>;

export type TradeKey = keyof typeof TRADE_INFO;
export const TRADES = Object.keys(TRADE_INFO) as [TradeKey, ...TradeKey[]];

export function isTrade(value: string): value is TradeKey {
  return Object.hasOwn(TRADE_INFO, value);
}

export function tradeLabel(lang: "es" | "en", trade: string) {
  return isTrade(trade) ? TRADE_INFO[trade][lang] : trade;
}

/** Every trade from A to Z in the language on screen, with "Other" last. */
export function tradesByName(lang: "es" | "en"): TradeKey[] {
  return [...TRADES].sort((a, b) => Number(a === "other") - Number(b === "other") || TRADE_INFO[a][lang].localeCompare(TRADE_INFO[b][lang], lang));
}

/** An owner's trades in the order of the list above, so the main one (the first) never depends on the language they picked them in. */
export function inTradeOrder(picked: readonly TradeKey[]): TradeKey[] {
  return TRADES.filter((k) => picked.includes(k));
}

export type LineTemplate = Words & { kind: "labor" | "material" | "other" };

const t = (es: string, en: string, kind: LineTemplate["kind"] = "labor"): LineTemplate => ({ es, en, kind });
const m = (es: string, en: string) => t(es, en, "material");
const o = (es: string, en: string) => t(es, en, "other");

export const LINE_TEMPLATES: Record<TradeKey, LineTemplate[]> = {
  landscaping: [
    t("Cortar el pasto y orillar", "Lawn mowing and edging"),
    t("Limpieza de hojas", "Leaf cleanup"),
    t("Podar arbustos", "Shrub trimming"),
    m("Mulch (por yarda)", "Mulch (per yard)"),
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
  construction: [
    t("Mano de obra (por hora)", "Labor (per hour)"),
    t("Demolición y retiro de escombro", "Demolition and debris removal"),
    m("Materiales", "Materials"),
    o("Contenedor de basura", "Dumpster rental"),
    o("Permiso de construcción", "Building permit"),
  ],
  painting: [
    t("Pintura interior (por pie cuadrado)", "Interior painting (per sq ft)"),
    t("Pintura exterior (por pie cuadrado)", "Exterior painting (per sq ft)"),
    t("Preparación: tapar, lijar y proteger", "Prep: masking, sanding and protection"),
    t("Resanar paredes", "Drywall patching"),
    m("Pintura (por galón)", "Paint (per gallon)"),
    m("Primer / sellador (por galón)", "Primer (per gallon)"),
  ],
  concrete: [
    t("Colado de concreto (por pie cuadrado)", "Concrete pour (per sq ft)"),
    t("Quitar concreto viejo (por pie cuadrado)", "Old concrete removal (per sq ft)"),
    m("Concreto premezclado (por yarda)", "Ready-mix concrete (per yard)"),
    m("Varilla / malla", "Rebar / wire mesh"),
    o("Bomba de concreto", "Concrete pump"),
  ],
  drywall: [
    t("Colgar drywall (por hoja)", "Hang drywall (per sheet)"),
    t("Encintar y enmasillar (por hoja)", "Tape and mud (per sheet)"),
    t("Reparación de drywall", "Drywall repair"),
    t("Textura", "Texture"),
    m("Hojas de drywall", "Drywall sheets"),
  ],
  roofing: [
    t("Instalación de techo (por square)", "Roof installation (per square)"),
    t("Quitar techo viejo (por square)", "Roof tear-off (per square)"),
    t("Reparación de techo", "Roof repair"),
    m("Tejas (por bulto)", "Shingles (per bundle)"),
    o("Contenedor de basura", "Dumpster rental"),
  ],
  fencing: [
    t("Instalación de cerca (por pie lineal)", "Fence installation (per linear ft)"),
    m("Panel de cerca", "Fence panel"),
    m("Poste", "Fence post"),
    m("Concreto (por bolsa)", "Concrete (per bag)"),
    m("Puerta de cerca", "Gate"),
    m("Herrajes de puerta", "Gate hardware"),
    t("Quitar cerca vieja (por pie lineal)", "Old fence removal (per linear ft)"),
  ],
  pavers: [
    t("Instalación de adoquín (por pie cuadrado)", "Paver installation (per sq ft)"),
    t("Muro de contención (por pie cuadrado)", "Retaining wall (per sq ft)"),
    m("Adoquines (por pie cuadrado)", "Pavers (per sq ft)"),
    m("Grava base (por tonelada)", "Base gravel (per ton)"),
    m("Arena (por tonelada)", "Sand (per ton)"),
  ],
  flooring: [
    t("Instalación de piso (por pie cuadrado)", "Floor installation (per sq ft)"),
    t("Quitar piso viejo (por pie cuadrado)", "Old floor removal (per sq ft)"),
    m("Piso de vinil (por pie cuadrado)", "Vinyl plank (per sq ft)"),
    m("Base / underlayment", "Underlayment"),
    m("Zoclo (por pie lineal)", "Baseboard (per linear ft)"),
  ],
  tile: [
    t("Instalación de azulejo (por pie cuadrado)", "Tile installation (per sq ft)"),
    t("Quitar azulejo viejo", "Old tile removal"),
    m("Azulejo (por pie cuadrado)", "Tile (per sq ft)"),
    m("Pegamento (thinset)", "Thinset"),
    m("Boquilla (grout)", "Grout"),
  ],
  decks: [
    t("Construcción de deck (por pie cuadrado)", "Deck build (per sq ft)"),
    t("Lijar y sellar deck", "Deck sanding and sealing"),
    m("Madera para deck", "Decking boards"),
    m("Tornillería y herrajes", "Screws and hardware"),
    o("Permiso", "Permit"),
  ],
  siding: [
    t("Instalación de siding (por square)", "Siding installation (per square)"),
    t("Quitar siding viejo", "Old siding removal"),
    m("Siding de vinil (por square)", "Vinyl siding (per square)"),
    m("Molduras y esquinas", "Trim and corners"),
  ],
  gutters: [
    t("Instalación de canaleta (por pie lineal)", "Gutter installation (per linear ft)"),
    t("Limpieza de canaletas", "Gutter cleaning"),
    m("Canaleta de aluminio (por pie)", "Aluminum gutter (per ft)"),
    m("Bajante", "Downspout"),
    m("Protector de canaleta", "Gutter guard"),
  ],
  framing: [
    t("Estructura de paredes (por pie lineal)", "Wall framing (per linear ft)"),
    m("Madera 2x4", "2x4 studs"),
    m("Madera 2x6", "2x6 studs"),
    m("Clavos y tornillos", "Nails and screws"),
  ],
  moving: [
    t("Mudanza (por persona, por hora)", "Moving labor (per mover, per hour)"),
    o("Camión y gasolina (por viaje)", "Moving truck and fuel (per trip)"),
    t("Empacar (por caja)", "Packing (per box)"),
    m("Caja, cinta y papel", "Box, tape and paper"),
    t("Escaleras en mudanza (por piso)", "Moving: stairs (per flight)"),
    t("Mover piano", "Piano moving"),
  ],
  demolition: [
    t("Demolición", "Demolition"),
    t("Retiro de escombro", "Debris removal"),
    o("Contenedor de basura", "Dumpster rental"),
    o("Cuota del basurero", "Dump fee"),
  ],
  junk_removal: [
    t("Retiro de basura (carga completa)", "Junk removal (full load)"),
    t("Retiro de basura (media carga)", "Junk removal (half load)"),
    t("Retiro de muebles o aparatos", "Furniture or appliance removal"),
    o("Cuota del basurero", "Dump fee"),
  ],
  pressure_washing: [
    t("Lavado de casa", "House wash"),
    t("Lavado de entrada (driveway)", "Driveway wash"),
    t("Lavado de deck o patio", "Deck or patio wash"),
    m("Químico de limpieza", "Cleaning solution"),
  ],
  tree_service: [
    t("Cortar árbol", "Tree removal"),
    t("Podar árbol", "Tree trimming"),
    t("Quitar tocón", "Stump grinding"),
    t("Retiro de ramas", "Branch haul-away"),
  ],
  masonry: [
    t("Trabajo de bloque o ladrillo", "Block or brick work"),
    t("Estuco (por pie cuadrado)", "Stucco (per sq ft)"),
    t("Reparación de estuco", "Stucco repair"),
    m("Bloques", "Blocks"),
    m("Mortero (por bolsa)", "Mortar (per bag)"),
  ],
  insulation: [
    t("Aislamiento de ático (por pie cuadrado)", "Attic insulation (per sq ft)"),
    t("Aislamiento de paredes (por pie cuadrado)", "Wall insulation (per sq ft)"),
    m("Rollos de aislamiento", "Insulation batts"),
    m("Aislamiento soplado (por bolsa)", "Blown-in insulation (per bag)"),
  ],
  windows_doors: [
    t("Instalación de ventana", "Window installation"),
    t("Instalación de puerta", "Door installation"),
    m("Ventana", "Window"),
    m("Puerta", "Door"),
    m("Molduras", "Trim"),
  ],
  plumbing: [
    t("Visita de servicio", "Service call"),
    t("Instalar calentador de agua", "Water heater install"),
    t("Destapar drenaje", "Drain cleaning"),
    t("Cambiar llave o inodoro", "Faucet or toilet replacement"),
    m("Materiales de plomería", "Plumbing materials"),
  ],
  electrical: [
    t("Visita de servicio", "Service call"),
    t("Instalar contacto o apagador", "Outlet or switch install"),
    t("Instalar lámpara o ventilador", "Light or ceiling fan install"),
    t("Cambio de panel eléctrico", "Electrical panel upgrade"),
    m("Materiales eléctricos", "Electrical materials"),
  ],
  hvac: [
    t("Visita de servicio", "Service call"),
    t("Mantenimiento de A/C", "A/C tune-up"),
    t("Instalación de sistema", "System installation"),
    m("Filtro", "Filter"),
    m("Refrigerante (por libra)", "Refrigerant (per lb)"),
  ],
  pools: [
    t("Servicio semanal de alberca", "Weekly pool service"),
    t("Abrir o cerrar alberca", "Pool opening or closing"),
    t("Limpieza verde (agua verde)", "Green pool cleanup"),
    m("Químicos", "Chemicals"),
  ],
  irrigation: [
    t("Instalar zona de riego", "Sprinkler zone install"),
    t("Reparar riego", "Sprinkler repair"),
    t("Arrancar o cerrar el sistema", "System startup or winterizing"),
    m("Aspersor", "Sprinkler head"),
    m("Válvula", "Valve"),
  ],
  handyman: [
    t("Mano de obra (por hora)", "Labor (per hour)"),
    t("Reparaciones pequeñas", "Small repairs"),
    t("Armar muebles", "Furniture assembly"),
    t("Colgar cuadros o TV", "Hang pictures or TV"),
    m("Materiales", "Materials"),
  ],
  other: [
    t("Mano de obra", "Labor"),
    m("Materiales", "Materials"),
  ],
};

// Materials calculators: turn a few measurements into a priced list of
// materials and labor. Plain arithmetic, so the same input always gives the
// same answer. Every number here is a starting point the owner can change in
// Ajustes > Precios y medidas.
//
// This file has no imports on purpose, so its tests run with plain `node --test`.

export type MaterialKind = "labor" | "material" | "other";

export type Material = {
  es: string;
  en: string;
  kind: MaterialKind;
  group: "fencing" | "painting";
  /** Starting price in cents: a rough retail estimate, not a quote. */
  cents: number;
};

/** Every priced item the calculators use. Keys are stored in each business's price book. */
export const MATERIALS = {
  // Fencing (wood or vinyl panels)
  fence_panel_wood: { es: "Panel de cerca de madera", en: "Wood fence panel", kind: "material", group: "fencing", cents: 6500 },
  fence_panel_vinyl: { es: "Panel de cerca de vinil", en: "Vinyl fence panel", kind: "material", group: "fencing", cents: 14000 },
  fence_post_wood: { es: "Poste de madera 4x4", en: "4x4 wood post", kind: "material", group: "fencing", cents: 1800 },
  fence_post_vinyl: { es: "Poste de vinil", en: "Vinyl post", kind: "material", group: "fencing", cents: 4500 },
  fence_gate_post: { es: "Poste de puerta (reforzado)", en: "Gate post (heavy duty)", kind: "material", group: "fencing", cents: 3500 },
  fence_gate: { es: "Puerta de cerca", en: "Fence gate", kind: "material", group: "fencing", cents: 12000 },
  fence_gate_hardware: { es: "Herrajes de puerta (bisagras y pestillo)", en: "Gate hardware (hinges and latch)", kind: "material", group: "fencing", cents: 3500 },
  fence_concrete_bag: { es: "Concreto de fraguado rápido (bolsa de 50 lb)", en: "Fast-setting concrete (50 lb bag)", kind: "material", group: "fencing", cents: 800 },
  fence_bracket: { es: "Soporte para panel", en: "Panel bracket", kind: "material", group: "fencing", cents: 250 },
  fence_screws_box: { es: "Caja de tornillos para exterior", en: "Box of exterior screws", kind: "material", group: "fencing", cents: 1200 },
  fence_labor_ft: { es: "Instalación de cerca (por pie lineal)", en: "Fence installation (per linear ft)", kind: "labor", group: "fencing", cents: 1500 },
  fence_labor_gate: { es: "Instalación de puerta", en: "Gate installation", kind: "labor", group: "fencing", cents: 7500 },
  fence_removal_ft: { es: "Quitar cerca vieja (por pie lineal)", en: "Old fence removal (per linear ft)", kind: "labor", group: "fencing", cents: 500 },
  // Painting
  paint_gallon: { es: "Pintura (galón)", en: "Paint (gallon)", kind: "material", group: "painting", cents: 4500 },
  primer_gallon: { es: "Primer / sellador (galón)", en: "Primer (gallon)", kind: "material", group: "painting", cents: 3000 },
  paint_tape: { es: "Cinta de pintor (rollo)", en: "Painter's tape (roll)", kind: "material", group: "painting", cents: 700 },
  paint_drop_cloth: { es: "Lona protectora", en: "Drop cloth", kind: "material", group: "painting", cents: 1200 },
  paint_roller: { es: "Rodillo (repuesto)", en: "Roller cover", kind: "material", group: "painting", cents: 800 },
  paint_patch: { es: "Masilla para resanar", en: "Patching compound", kind: "material", group: "painting", cents: 1000 },
  paint_labor_sqft: { es: "Pintura, mano de obra (por pie cuadrado)", en: "Painting labor (per sq ft)", kind: "labor", group: "painting", cents: 200 },
  paint_labor_prep: { es: "Preparación y limpieza (por cuarto)", en: "Prep and cleanup (per room)", kind: "labor", group: "painting", cents: 7500 },
} satisfies Record<string, Material>;

export type MaterialKey = keyof typeof MATERIALS;
export const MATERIAL_KEYS = Object.keys(MATERIALS) as MaterialKey[];

/** Measurements and rules of thumb, also editable per business. */
export const SETTING_DEFAULTS = {
  fence_bags_per_post: 2,
  fence_bags_per_gate_post: 3,
  fence_brackets_per_panel: 4,
  fence_panels_per_screw_box: 10,
  fence_extra_panels_percent: 5,
  paint_coverage_sqft: 350,
  paint_coats: 2,
  primer_coverage_sqft: 300,
  door_sqft: 21,
  window_sqft: 15,
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;
export type Settings = Record<SettingKey, number>;
export type PriceBook = Partial<Record<MaterialKey, number>>;

export function resolveSettings(saved: Partial<Record<string, unknown>> | null | undefined): Settings {
  const out = { ...SETTING_DEFAULTS } as Settings;
  for (const key of Object.keys(SETTING_DEFAULTS) as SettingKey[]) {
    const v = Number(saved?.[key]);
    if (Number.isFinite(v) && v >= 0) out[key] = v;
  }
  return out;
}

export function priceOf(key: MaterialKey, book: PriceBook | null | undefined): number {
  const v = book?.[key];
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : MATERIALS[key].cents;
}

export type TakeoffLine = {
  key: MaterialKey;
  quantity: number;
  unit_price_cents: number;
  /** A short note on how the number was worked out, for the owner. */
  why_es: string;
  why_en: string;
};

const line = (key: MaterialKey, quantity: number, book: PriceBook | null | undefined, why_es: string, why_en: string): TakeoffLine => ({
  key,
  quantity,
  unit_price_cents: priceOf(key, book),
  why_es,
  why_en,
});

// ---------------------------------------------------------------
// Fence
// ---------------------------------------------------------------
export type FenceInput = {
  /** Total length, gates included. */
  linearFeet: number;
  /** Width of one panel, usually 6 or 8 ft. */
  panelWidth: number;
  material: "wood" | "vinyl";
  gates: { width: number; count: number }[];
  /** Separate straight stretches that don't touch (each needs one extra end post). Corners don't count. */
  runs: number;
  removeOld: boolean;
};

export type FenceResult = {
  gateFeet: number;
  fenceFeet: number;
  panels: number;
  extraPanels: number;
  gateCount: number;
  posts: number;
  gatePosts: number;
  linePosts: number;
  concreteBags: number;
  lines: TakeoffLine[];
};

export function fenceTakeoff(input: FenceInput, settings: Settings, book?: PriceBook | null): FenceResult {
  const gates = input.gates.filter((g) => g.count > 0 && g.width > 0);
  const gateCount = gates.reduce((n, g) => n + Math.floor(g.count), 0);
  const gateFeet = gates.reduce((n, g) => n + g.width * Math.floor(g.count), 0);
  const fenceFeet = Math.max(0, input.linearFeet - gateFeet);
  const panelWidth = input.panelWidth > 0 ? input.panelWidth : 8;
  const panels = Math.ceil(round2(fenceFeet / panelWidth));
  const extraPanels = panels > 0 ? Math.ceil((panels * settings.fence_extra_panels_percent) / 100) : 0;
  const runs = Math.max(1, Math.floor(input.runs || 1));
  // Each straight stretch needs one more post than it has openings.
  const sections = panels + gateCount;
  const posts = sections > 0 ? sections + runs : 0;
  const gatePosts = Math.min(posts, gateCount * 2);
  const linePosts = posts - gatePosts;
  const concreteBags = Math.ceil(linePosts * settings.fence_bags_per_post + gatePosts * settings.fence_bags_per_gate_post);
  const brackets = panels * settings.fence_brackets_per_panel;
  const screwBoxes = panels > 0 ? Math.ceil(panels / Math.max(1, settings.fence_panels_per_screw_box)) : 0;
  const totalPanels = panels + extraPanels;

  const panelKey = input.material === "vinyl" ? "fence_panel_vinyl" : "fence_panel_wood";
  const postKey = input.material === "vinyl" ? "fence_post_vinyl" : "fence_post_wood";
  const lines: TakeoffLine[] = [];
  const add = (l: TakeoffLine) => l.quantity > 0 && lines.push(l);

  add(line(panelKey, totalPanels, book,
    `${fmt(fenceFeet)} pies de cerca ÷ ${fmt(panelWidth)} pies = ${panels} paneles${extraPanels ? ` + ${extraPanels} de repuesto` : ""}`,
    `${fmt(fenceFeet)} ft of fence ÷ ${fmt(panelWidth)} ft = ${panels} panels${extraPanels ? ` + ${extraPanels} spare` : ""}`));
  add(line(postKey, linePosts, book,
    `${posts} postes en total, menos ${gatePosts} de puerta`,
    `${posts} posts in total, minus ${gatePosts} gate posts`));
  add(line("fence_gate_post", gatePosts, book, "2 por puerta", "2 per gate"));
  add(line("fence_concrete_bag", concreteBags, book,
    `${settings.fence_bags_per_post} por poste, ${settings.fence_bags_per_gate_post} por poste de puerta`,
    `${settings.fence_bags_per_post} per post, ${settings.fence_bags_per_gate_post} per gate post`));
  add(line("fence_bracket", brackets, book,
    `${settings.fence_brackets_per_panel} por panel`, `${settings.fence_brackets_per_panel} per panel`));
  add(line("fence_screws_box", screwBoxes, book,
    `1 caja por cada ${settings.fence_panels_per_screw_box} paneles`, `1 box per ${settings.fence_panels_per_screw_box} panels`));
  for (const g of gates) {
    add(line("fence_gate", Math.floor(g.count), book, `Puerta de ${fmt(g.width)} pies`, `${fmt(g.width)} ft gate`));
  }
  add(line("fence_gate_hardware", gateCount, book, "1 juego por puerta", "1 set per gate"));
  add(line("fence_labor_ft", round2(fenceFeet + gateFeet), book, "Todo el largo, con puertas", "Full length, gates included"));
  add(line("fence_labor_gate", gateCount, book, "Por puerta", "Per gate"));
  if (input.removeOld) {
    add(line("fence_removal_ft", round2(input.linearFeet), book, "Todo el largo", "Full length"));
  }

  return { gateFeet, fenceFeet, panels, extraPanels, gateCount, posts, gatePosts, linePosts, concreteBags, lines };
}

// ---------------------------------------------------------------
// Painting (one room or one area)
// ---------------------------------------------------------------
export type PaintInput = {
  /** Either give the room size... */
  length: number;
  width: number;
  height: number;
  doors: number;
  windows: number;
  /** ...or the wall area directly (used when larger than 0). */
  wallSqft: number;
  ceiling: boolean;
  primer: boolean;
  rooms: number;
};

export type PaintResult = {
  wallArea: number;
  ceilingArea: number;
  paintArea: number;
  gallons: number;
  primerGallons: number;
  lines: TakeoffLine[];
};

export function paintTakeoff(input: PaintInput, settings: Settings, book?: PriceBook | null): PaintResult {
  const rooms = Math.max(1, Math.floor(input.rooms || 1));
  const perimeter = 2 * (Math.max(0, input.length) + Math.max(0, input.width));
  const openings = Math.max(0, input.doors) * settings.door_sqft + Math.max(0, input.windows) * settings.window_sqft;
  const roomWalls = Math.max(0, perimeter * Math.max(0, input.height) - openings);
  const wallArea = round2((input.wallSqft > 0 ? input.wallSqft : roomWalls) * rooms);
  const ceilingArea = input.ceiling ? round2(Math.max(0, input.length) * Math.max(0, input.width) * rooms) : 0;
  const paintArea = round2(wallArea + ceilingArea);
  const coats = Math.max(1, settings.paint_coats);
  const gallons = paintArea > 0 ? Math.ceil((paintArea * coats) / Math.max(1, settings.paint_coverage_sqft)) : 0;
  const primerGallons = input.primer && paintArea > 0 ? Math.ceil(paintArea / Math.max(1, settings.primer_coverage_sqft)) : 0;
  const tapeRolls = paintArea > 0 ? Math.max(1, Math.ceil((perimeter > 0 ? perimeter * rooms : Math.sqrt(paintArea) * 4) / 60)) : 0;

  const lines: TakeoffLine[] = [];
  const add = (l: TakeoffLine) => l.quantity > 0 && lines.push(l);
  add(line("paint_gallon", gallons, book,
    `${fmt(paintArea)} pies² × ${coats} manos ÷ ${settings.paint_coverage_sqft} pies² por galón`,
    `${fmt(paintArea)} sq ft × ${coats} coats ÷ ${settings.paint_coverage_sqft} sq ft per gallon`));
  add(line("primer_gallon", primerGallons, book,
    `1 mano, ${settings.primer_coverage_sqft} pies² por galón`, `1 coat, ${settings.primer_coverage_sqft} sq ft per gallon`));
  add(line("paint_tape", tapeRolls, book, "1 rollo por cada 60 pies de orilla", "1 roll per 60 ft of edges"));
  add(line("paint_drop_cloth", paintArea > 0 ? rooms : 0, book, "1 por cuarto", "1 per room"));
  add(line("paint_roller", gallons > 0 ? Math.max(1, Math.ceil(gallons / 2)) : 0, book, "1 por cada 2 galones", "1 per 2 gallons"));
  add(line("paint_patch", paintArea > 0 ? rooms : 0, book, "1 por cuarto", "1 per room"));
  add(line("paint_labor_sqft", paintArea, book,
    input.ceiling ? `Paredes ${fmt(wallArea)} + techo ${fmt(ceilingArea)} pies²` : `Paredes ${fmt(wallArea)} pies²`,
    input.ceiling ? `Walls ${fmt(wallArea)} + ceiling ${fmt(ceilingArea)} sq ft` : `Walls ${fmt(wallArea)} sq ft`));
  add(line("paint_labor_prep", paintArea > 0 ? rooms : 0, book, "Por cuarto", "Per room"));

  return { wallArea, ceilingArea, paintArea, gallons, primerGallons, lines };
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function fmt(n: number) {
  return String(round2(n));
}

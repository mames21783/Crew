import { fmt, lines, type Pack, type TakeoffLine, type Words } from "./types.ts";

// Fence types, grouped by how they're built.
const PANEL_TYPES = ["wood", "vinyl", "composite", "aluminum", "wrought_iron"];
const BUILT_TYPES = ["wood_built", "picket"];

const TYPE_NAMES: Record<string, Words> = {
  wood: { es: "Madera en paneles", en: "Wood panels" },
  wood_built: { es: "Madera armada en sitio (privacidad)", en: "Wood privacy, built on site" },
  picket: { es: "Picket (cerca baja decorativa)", en: "Picket (short decorative)" },
  vinyl: { es: "Vinil", en: "Vinyl" },
  composite: { es: "Compuesto", en: "Composite" },
  aluminum: { es: "Aluminio ornamental", en: "Ornamental aluminum" },
  wrought_iron: { es: "Hierro forjado / acero", en: "Wrought iron / steel" },
  chain_link: { es: "Ciclón (chain link)", en: "Chain link" },
  split_rail: { es: "Rústica (split rail)", en: "Split rail" },
  farm: { es: "Alambre de granja", en: "Farm / wire" },
};

const PANEL: Record<string, string> = {
  wood: "fence_panel_wood", vinyl: "fence_panel_vinyl", composite: "fence_panel_composite",
  aluminum: "fence_panel_aluminum", wrought_iron: "fence_panel_iron",
};
const POST: Record<string, string> = {
  wood: "fence_post_wood", vinyl: "fence_post_vinyl", composite: "fence_post_composite",
  aluminum: "fence_post_aluminum", wrought_iron: "fence_post_iron", wood_built: "fence_post_wood", picket: "fence_post_wood",
};
const GATE: Record<string, string> = {
  wood: "fence_gate", wood_built: "fence_gate", picket: "fence_gate", split_rail: "fence_gate",
  vinyl: "fence_gate_vinyl", composite: "fence_gate_composite", aluminum: "fence_gate_aluminum",
  wrought_iron: "fence_gate_iron", chain_link: "fence_cl_gate", farm: "fence_farm_gate",
};
// Driveway (double) gates cost far more than a walk gate.
const WIDE_GATE: Record<string, string> = {
  wood: "fence_gate_wide", wood_built: "fence_gate_wide", picket: "fence_gate_wide", split_rail: "fence_gate_wide",
  vinyl: "fence_gate_vinyl_wide", composite: "fence_gate_composite_wide", aluminum: "fence_gate_aluminum_wide",
  wrought_iron: "fence_gate_iron_wide", chain_link: "fence_cl_gate_wide", farm: "fence_farm_gate",
};
const LABOR: Record<string, string> = {
  wood: "fence_labor_ft", vinyl: "fence_labor_ft", composite: "fence_labor_ft",
  aluminum: "fence_labor_metal_ft", wrought_iron: "fence_labor_metal_ft",
  wood_built: "fence_labor_built_ft", picket: "fence_labor_built_ft",
  chain_link: "fence_labor_cl_ft", split_rail: "fence_labor_rural_ft", farm: "fence_labor_rural_ft",
};

export const fencing: Pack = {
  id: "fencing",
  trade: "fencing",
  es: "Cerca",
  en: "Fence",
  materials: {
    // Panel fences
    fence_panel_wood: { es: "Panel de cerca de madera", en: "Wood fence panel", kind: "material", cents: 8000 },
    fence_panel_vinyl: { es: "Panel de cerca de vinil", en: "Vinyl fence panel", kind: "material", cents: 16000 },
    fence_panel_composite: { es: "Panel de cerca de compuesto", en: "Composite fence panel", kind: "material", cents: 30000 },
    fence_panel_aluminum: { es: "Panel de aluminio ornamental", en: "Ornamental aluminum panel", kind: "material", cents: 12000 },
    fence_panel_iron: { es: "Panel de hierro / acero", en: "Wrought iron / steel panel", kind: "material", cents: 13000 },
    fence_post_wood: { es: "Poste de madera 4x4", en: "4x4 wood post", kind: "material", cents: 2000 },
    fence_post_vinyl: { es: "Poste de vinil", en: "Vinyl post", kind: "material", cents: 5000 },
    fence_post_composite: { es: "Poste de compuesto", en: "Composite post", kind: "material", cents: 9000 },
    fence_post_aluminum: { es: "Poste de aluminio", en: "Aluminum post", kind: "material", cents: 5000 },
    fence_post_iron: { es: "Poste de hierro / acero", en: "Iron / steel post", kind: "material", cents: 4500 },
    fence_gate_post: { es: "Poste de puerta (reforzado)", en: "Gate post (heavy duty)", kind: "material", cents: 4500 },
    fence_bracket: { es: "Soporte para panel", en: "Panel bracket", kind: "material", cents: 250 },
    fence_screws_box: { es: "Caja de tornillos para exterior", en: "Box of exterior screws", kind: "material", cents: 1200 },
    fence_concrete_bag: { es: "Concreto de fraguado rápido (bolsa de 50 lb)", en: "Fast-setting concrete (50 lb bag)", kind: "material", cents: 800 },
    // Built on site (privacy and picket)
    fence_rail_2x4: { es: "Riel de madera 2x4 de 8 pies", en: "2x4 x 8 ft wood rail", kind: "material", cents: 800 },
    fence_picket_privacy: { es: "Tabla de privacidad 1x6", en: "1x6 privacy picket", kind: "material", cents: 350 },
    fence_picket_short: { es: "Picket decorativo", en: "Decorative picket", kind: "material", cents: 250 },
    // Chain link
    fence_cl_fabric_roll: { es: "Rollo de malla ciclón (50 pies)", en: "Chain link fabric roll (50 ft)", kind: "material", cents: 13000 },
    fence_cl_line_post: { es: "Poste de línea para ciclón", en: "Chain link line post", kind: "material", cents: 2200 },
    fence_cl_terminal_post: { es: "Poste terminal para ciclón (esquina, final o puerta)", en: "Chain link terminal post (end, corner or gate)", kind: "material", cents: 4000 },
    fence_cl_top_rail: { es: "Riel superior (10.5 pies)", en: "Top rail (10.5 ft)", kind: "material", cents: 2500 },
    fence_cl_tension_bar: { es: "Barra de tensión", en: "Tension bar", kind: "material", cents: 700 },
    fence_cl_tension_band: { es: "Banda de tensión", en: "Tension band", kind: "material", cents: 150 },
    fence_cl_brace_band: { es: "Banda de refuerzo", en: "Brace band", kind: "material", cents: 200 },
    fence_cl_rail_end: { es: "Copa de riel", en: "Rail end cup", kind: "material", cents: 300 },
    fence_cl_post_cap: { es: "Tapa de poste", en: "Post cap", kind: "material", cents: 300 },
    fence_cl_ties_bag: { es: "Bolsa de amarres de aluminio (50)", en: "Bag of aluminum fence ties (50)", kind: "material", cents: 1200 },
    // Split rail and farm
    fence_sr_post: { es: "Poste rústico (split rail)", en: "Split rail post", kind: "material", cents: 2500 },
    fence_sr_rail: { es: "Riel rústico de 10 pies", en: "10 ft split rail", kind: "material", cents: 1800 },
    fence_farm_wire_roll: { es: "Rollo de malla de granja (330 pies)", en: "Field fence roll (330 ft)", kind: "material", cents: 28000 },
    fence_farm_t_post: { es: "Poste T de metal", en: "Steel T-post", kind: "material", cents: 800 },
    fence_farm_corner_post: { es: "Poste de esquina tratado (6 pulgadas)", en: "Treated corner post (6 in)", kind: "material", cents: 2500 },
    fence_farm_brace_rail: { es: "Riel de refuerzo para esquina", en: "Corner brace rail", kind: "material", cents: 1500 },
    fence_farm_clips_bag: { es: "Bolsa de clips para poste T (50)", en: "Bag of T-post clips (50)", kind: "material", cents: 900 },
    // Gates
    fence_gate: { es: "Puerta de cerca de madera", en: "Wood fence gate", kind: "material", cents: 15000 },
    fence_gate_vinyl: { es: "Puerta de vinil", en: "Vinyl gate", kind: "material", cents: 30000 },
    fence_gate_composite: { es: "Puerta de compuesto", en: "Composite gate", kind: "material", cents: 40000 },
    fence_gate_aluminum: { es: "Puerta de aluminio", en: "Aluminum gate", kind: "material", cents: 45000 },
    fence_gate_iron: { es: "Puerta de hierro / acero", en: "Iron / steel gate", kind: "material", cents: 30000 },
    fence_cl_gate: { es: "Puerta de ciclón", en: "Chain link gate", kind: "material", cents: 15000 },
    fence_farm_gate: { es: "Puerta de granja de metal", en: "Steel farm gate", kind: "material", cents: 25000 },
    fence_gate_wide: { es: "Puerta doble de madera (para carro)", en: "Wood double drive gate", kind: "material", cents: 40000 },
    fence_gate_vinyl_wide: { es: "Puerta doble de vinil (para carro)", en: "Vinyl double drive gate", kind: "material", cents: 90000 },
    fence_gate_composite_wide: { es: "Puerta doble de compuesto (para carro)", en: "Composite double drive gate", kind: "material", cents: 120000 },
    fence_gate_aluminum_wide: { es: "Puerta doble de aluminio (para carro)", en: "Aluminum double drive gate", kind: "material", cents: 90000 },
    fence_gate_iron_wide: { es: "Puerta doble de hierro / acero (para carro)", en: "Iron / steel double drive gate", kind: "material", cents: 100000 },
    fence_cl_gate_wide: { es: "Puerta doble de ciclón (para carro)", en: "Chain link double drive gate", kind: "material", cents: 35000 },
    fence_gate_hardware_wide: { es: "Herrajes de puerta doble (bisagras, pasador al piso y cerrojo)", en: "Double gate hardware (hinges, drop rod and latch)", kind: "material", cents: 7500 },
    fence_gate_hardware: { es: "Herrajes de puerta (bisagras y pestillo)", en: "Gate hardware (hinges and latch)", kind: "material", cents: 3500 },
    fence_pool_gate_kit: { es: "Herrajes de puerta de piscina (cierre automático)", en: "Pool gate hardware (self-closing, self-latching)", kind: "material", cents: 12000 },
    // Labor
    fence_labor_ft: { es: "Instalación de cerca de paneles (por pie lineal)", en: "Panel fence installation (per linear ft)", kind: "labor", cents: 1500 },
    fence_labor_built_ft: { es: "Instalación de cerca armada (por pie lineal)", en: "Built fence installation (per linear ft)", kind: "labor", cents: 2000 },
    fence_labor_metal_ft: { es: "Instalación de cerca de metal (por pie lineal)", en: "Metal fence installation (per linear ft)", kind: "labor", cents: 1800 },
    fence_labor_cl_ft: { es: "Instalación de ciclón (por pie lineal)", en: "Chain link installation (per linear ft)", kind: "labor", cents: 1000 },
    fence_labor_rural_ft: { es: "Instalación de cerca rústica o de granja (por pie lineal)", en: "Split rail or farm fence installation (per linear ft)", kind: "labor", cents: 600 },
    fence_labor_gate: { es: "Instalación de puerta", en: "Gate installation", kind: "labor", cents: 15000 },
    fence_labor_gate_wide: { es: "Instalación de puerta doble (para carro)", en: "Double drive gate installation", kind: "labor", cents: 30000 },
    fence_removal_ft: { es: "Quitar y llevarse la cerca vieja (por pie lineal)", en: "Old fence removal and haul-away (per linear ft)", kind: "labor", cents: 600 },
  },
  settings: {
    fence_bags_per_post: { es: "Bolsas de concreto por poste", en: "Concrete bags per post", value: 2 },
    fence_bags_per_gate_post: { es: "Bolsas de concreto por poste de puerta o esquina", en: "Concrete bags per gate or corner post", value: 3 },
    fence_alu_bags_per_post: { es: "Bolsas de concreto por poste de aluminio", en: "Concrete bags per aluminum post", value: 1 },
    fence_brackets_per_panel: { es: "Soportes por panel", en: "Brackets per panel", value: 4 },
    fence_panels_per_screw_box: { es: "Paneles por caja de tornillos", en: "Panels per box of screws", value: 10 },
    fence_extra_panels_percent: { es: "Paneles de repuesto (%)", en: "Spare panels (%)", value: 5 },
    fence_built_post_spacing: { es: "Distancia entre postes, cerca armada (pies)", en: "Post spacing, built fence (ft)", value: 8 },
    fence_privacy_picket_width: { es: "Ancho de tabla de privacidad (pulgadas)", en: "Privacy picket width (in)", value: 5.5 },
    fence_picket_width: { es: "Ancho de picket (pulgadas)", en: "Picket width (in)", value: 3.5 },
    fence_picket_gap: { es: "Espacio entre pickets (pulgadas)", en: "Gap between pickets (in)", value: 2.5 },
    fence_extra_pickets_percent: { es: "Tablas de repuesto (%)", en: "Spare pickets (%)", value: 5 },
    fence_built_feet_per_screw_box: { es: "Pies de cerca armada por caja de tornillos", en: "Feet of built fence per box of screws", value: 50 },
    fence_cl_post_spacing: { es: "Distancia entre postes de ciclón (pies)", en: "Chain link post spacing (ft)", value: 10 },
    fence_sr_rails_per_section: { es: "Rieles por sección (split rail)", en: "Rails per section (split rail)", value: 2 },
    fence_sr_bags_per_post: { es: "Bolsas de concreto por poste rústico", en: "Concrete bags per split rail post", value: 0 },
    fence_farm_post_spacing: { es: "Distancia entre postes T (pies)", en: "T-post spacing (ft)", value: 10 },
    fence_farm_clips_per_post: { es: "Clips por poste T", en: "Clips per T-post", value: 5 },
  },
  sizes: [["linear_feet"]],
  fields: [
    { id: "linear_feet", type: "number", value: null, placeholder: "200", es: "Largo total con puertas (pies lineales)", en: "Total length with gates (linear ft)" },
    {
      id: "material", type: "choice", value: "wood", es: "Tipo de cerca", en: "Fence type",
      options: Object.entries(TYPE_NAMES).map(([value, w]) => ({ value, ...w })),
    },
    {
      id: "panel_width", type: "number", value: 8, es: "Ancho del panel (pies)", en: "Panel width (ft)",
      help: { es: "Algunos paneles de vinil son de 6 pies.", en: "Some vinyl panels are 6 ft." },
      showWhen: { field: "material", values: PANEL_TYPES.filter((t) => t !== "aluminum") },
    },
    {
      id: "alu_panel_width", type: "number", value: 6, es: "Ancho del panel (pies)", en: "Panel width (ft)",
      showWhen: { field: "material", values: ["aluminum"] },
    },
    { id: "height", type: "number", value: 6, es: "Altura (pies)", en: "Height (ft)", showWhen: { field: "material", values: [...BUILT_TYPES, "chain_link"] } },
    { id: "gates", type: "number", value: 0, es: "Puertas", en: "Gates" },
    { id: "gate_width", type: "number", value: 4, es: "Ancho de puerta (pies)", en: "Gate width (ft)" },
    { id: "wide_gates", type: "number", value: 0, es: "Puertas anchas (para carro)", en: "Wide gates (driveway)" },
    { id: "wide_gate_width", type: "number", value: 10, es: "Ancho de puerta ancha (pies)", en: "Wide gate width (ft)" },
    {
      id: "runs", type: "number", value: 1, es: "Tramos separados", en: "Separate runs",
      help: { es: "Partes de cerca que no se tocan entre sí. Las esquinas no cuentan.", en: "Stretches of fence that don't touch each other. Corners don't count." },
    },
    { id: "pool_gates", type: "check", value: false, es: "Puertas de piscina (cierre automático)", en: "Pool gates (self-closing)" },
    { id: "remove_old", type: "check", value: false, es: "Quitar cerca vieja", en: "Remove old fence" },
  ],
  compute: ({ num, text, check, rule, line }) => {
    const type = TYPE_NAMES[text("material")] ? text("material") : "wood";
    const name = TYPE_NAMES[type];
    const gateList = [
      { width: num("gate_width"), count: Math.floor(num("gates")), wide: false },
      { width: num("wide_gate_width"), count: Math.floor(num("wide_gates")), wide: true },
    ].filter((g) => g.width > 0 && g.count > 0);
    const gateCount = gateList.reduce((n, g) => n + g.count, 0);
    const gateFeet = gateList.reduce((n, g) => n + g.width * g.count, 0);
    const wideGates = gateList.filter((g) => g.wide).reduce((n, g) => n + g.count, 0);
    const walkGates = gateCount - wideGates;
    const length = num("linear_feet");
    const fenceFeet = Math.max(0, length - gateFeet);
    const runs = Math.max(1, Math.floor(num("runs") || 1));
    const height = num("height") || 6;
    const isPanel = PANEL_TYPES.includes(type);

    // Distance between posts for this type.
    const spacing = type === "aluminum"
      ? num("alu_panel_width") || 6
      : isPanel
      ? num("panel_width") || 8
      : BUILT_TYPES.includes(type)
        ? rule("fence_built_post_spacing") || 8
        : type === "chain_link"
          ? rule("fence_cl_post_spacing") || 10
          : type === "farm"
            ? rule("fence_farm_post_spacing") || 10
            : 10; // split rail: one 10 ft rail per section
    const sections = Math.ceil(Math.round((fenceFeet / spacing) * 100) / 100);
    // Each straight stretch needs one more post than it has openings.
    const openings = sections + gateCount;
    const posts = openings > 0 ? openings + runs : 0;
    // Posts that take more strain: gate posts, and run ends for chain link and farm fences.
    const strong = type === "chain_link" || type === "farm" ? Math.min(posts, gateCount * 2 + runs * 2) : Math.min(posts, gateCount * 2);
    const linePosts = posts - strong;
    const bagsPost = type === "split_rail" ? rule("fence_sr_bags_per_post")
      : type === "farm" ? 0
      : type === "aluminum" ? rule("fence_alu_bags_per_post")
      : rule("fence_bags_per_post");
    const bagsStrong = rule("fence_bags_per_gate_post");
    const concreteBags = Math.ceil(linePosts * bagsPost + strong * bagsStrong);

    const out: (TakeoffLine | null)[] = [];
    const numbers: Record<string, number> = { gateFeet, fenceFeet, gateCount, sections, posts, gatePosts: Math.min(posts, gateCount * 2), linePosts, concreteBags };
    let main: Words = { es: "", en: "" };

    if (isPanel) {
      const extra = sections > 0 ? Math.ceil((sections * rule("fence_extra_panels_percent")) / 100) : 0;
      numbers.panels = sections;
      numbers.extraPanels = extra;
      main = { es: `${sections + extra} paneles`, en: `${sections + extra} panels` };
      out.push(
        line(PANEL[type], sections + extra, {
          es: `${fmt(fenceFeet)} pies de cerca ÷ ${fmt(spacing)} pies = ${sections} paneles${extra ? ` + ${extra} de repuesto` : ""}`,
          en: `${fmt(fenceFeet)} ft of fence ÷ ${fmt(spacing)} ft = ${sections} panels${extra ? ` + ${extra} spare` : ""}`,
        }),
        line(POST[type], linePosts, { es: `${posts} postes en total, menos ${strong} de puerta`, en: `${posts} posts in total, minus ${strong} gate posts` }),
        line("fence_gate_post", strong, { es: "2 por puerta", en: "2 per gate" }),
      );
      // Aluminum panels slide into the posts, so they need no brackets.
      if (type === "wood" || type === "wrought_iron") {
        const perPanel = rule("fence_brackets_per_panel");
        const perBox = Math.max(1, rule("fence_panels_per_screw_box"));
        out.push(
          line("fence_bracket", sections * perPanel, { es: `${perPanel} por panel`, en: `${perPanel} per panel` }),
          line("fence_screws_box", sections > 0 ? Math.ceil(sections / perBox) : 0, { es: `1 caja por cada ${perBox} paneles`, en: `1 box per ${perBox} panels` }),
        );
      }
    } else if (BUILT_TYPES.includes(type)) {
      const privacy = type === "wood_built";
      const railsPer = height <= 4 ? 2 : height <= 6 ? 3 : 4;
      const rails = Math.ceil((fenceFeet * railsPer) / 8);
      const width = privacy ? rule("fence_privacy_picket_width") || 5.5 : (rule("fence_picket_width") || 3.5) + rule("fence_picket_gap");
      const base = Math.ceil(Math.round(((fenceFeet * 12) / width) * 100) / 100);
      const pickets = base > 0 ? base + Math.ceil((base * rule("fence_extra_pickets_percent")) / 100) : 0;
      const perBox = Math.max(1, rule("fence_built_feet_per_screw_box"));
      numbers.rails = rails;
      numbers.pickets = pickets;
      main = { es: `${pickets} tablas, ${rails} rieles`, en: `${pickets} pickets, ${rails} rails` };
      out.push(
        line(privacy ? "fence_picket_privacy" : "fence_picket_short", pickets, {
          es: `${fmt(fenceFeet)} pies × 12 ÷ ${fmt(width)} pulgadas, más repuesto`,
          en: `${fmt(fenceFeet)} ft × 12 ÷ ${fmt(width)} in, plus spares`,
        }),
        line("fence_rail_2x4", rails, { es: `${railsPer} rieles por sección de 8 pies (altura ${fmt(height)} pies)`, en: `${railsPer} rails per 8 ft section (${fmt(height)} ft tall)` }),
        line(POST[type], linePosts, { es: `Cada ${fmt(spacing)} pies; ${posts} en total, menos ${strong} de puerta`, en: `Every ${fmt(spacing)} ft; ${posts} in total, minus ${strong} gate posts` }),
        line("fence_gate_post", strong, { es: "2 por puerta", en: "2 per gate" }),
        line("fence_screws_box", fenceFeet > 0 ? Math.ceil(fenceFeet / perBox) : 0, { es: `1 caja por cada ${perBox} pies`, en: `1 box per ${perBox} ft` }),
      );
    } else if (type === "chain_link") {
      const rolls = Math.ceil(Math.round((fenceFeet / 50) * 100) / 100);
      const topRails = Math.ceil(Math.round((fenceFeet / 10.5) * 100) / 100);
      const bands = Math.max(1, Math.round(height) - 1);
      const ties = Math.ceil(linePosts * Math.round(height) + fenceFeet / 2);
      numbers.rolls = rolls;
      numbers.terminalPosts = strong;
      main = { es: `${rolls} rollos de malla`, en: `${rolls} fabric rolls` };
      out.push(
        line("fence_cl_fabric_roll", rolls, { es: `${fmt(fenceFeet)} pies ÷ 50`, en: `${fmt(fenceFeet)} ft ÷ 50` }),
        line("fence_cl_top_rail", topRails, { es: `${fmt(fenceFeet)} pies ÷ 10.5`, en: `${fmt(fenceFeet)} ft ÷ 10.5` }),
        line("fence_cl_line_post", linePosts, { es: `Cada ${fmt(spacing)} pies`, en: `Every ${fmt(spacing)} ft` }),
        line("fence_cl_terminal_post", strong, { es: "2 por tramo y 2 por puerta", en: "2 per run and 2 per gate" }),
        line("fence_cl_tension_bar", strong, { es: "1 por poste terminal", en: "1 per terminal post" }),
        line("fence_cl_tension_band", strong * bands, { es: `${bands} por poste terminal (altura ${fmt(height)} pies)`, en: `${bands} per terminal post (${fmt(height)} ft tall)` }),
        line("fence_cl_brace_band", strong, { es: "1 por poste terminal", en: "1 per terminal post" }),
        line("fence_cl_rail_end", strong, { es: "1 por poste terminal", en: "1 per terminal post" }),
        line("fence_cl_post_cap", posts, { es: "1 por poste", en: "1 per post" }),
        line("fence_cl_ties_bag", ties > 0 ? Math.ceil(ties / 50) : 0, { es: `${ties} amarres, en bolsas de 50`, en: `${ties} ties, in bags of 50` }),
      );
    } else if (type === "split_rail") {
      const railsPer = Math.max(1, Math.round(rule("fence_sr_rails_per_section")));
      numbers.rails = sections * railsPer;
      main = { es: `${sections * railsPer} rieles`, en: `${sections * railsPer} rails` };
      out.push(
        line("fence_sr_rail", sections * railsPer, { es: `${sections} secciones de 10 pies × ${railsPer} rieles`, en: `${sections} sections of 10 ft × ${railsPer} rails` }),
        line("fence_sr_post", posts, { es: `${posts} postes en total`, en: `${posts} posts in total` }),
      );
    } else {
      // Farm / wire
      const rolls = Math.ceil(Math.round((fenceFeet / 330) * 100) / 100);
      const clips = linePosts * rule("fence_farm_clips_per_post");
      numbers.rolls = rolls;
      main = { es: `${rolls} rollos de malla, ${linePosts} postes T`, en: `${rolls} wire rolls, ${linePosts} T-posts` };
      out.push(
        line("fence_farm_wire_roll", rolls, { es: `${fmt(fenceFeet)} pies ÷ 330`, en: `${fmt(fenceFeet)} ft ÷ 330` }),
        line("fence_farm_t_post", linePosts, { es: `Cada ${fmt(spacing)} pies`, en: `Every ${fmt(spacing)} ft` }),
        line("fence_farm_corner_post", strong, { es: "En los extremos y en las puertas", en: "At the ends and at gates" }),
        line("fence_farm_brace_rail", strong, { es: "1 por poste de esquina", en: "1 per corner post" }),
        line("fence_farm_clips_bag", clips > 0 ? Math.ceil(clips / 50) : 0, { es: `${clips} clips, en bolsas de 50`, en: `${clips} clips, in bags of 50` }),
      );
    }

    out.push(
      line("fence_concrete_bag", concreteBags, {
        es: `${bagsPost} por poste, ${bagsStrong} por poste de puerta o esquina`,
        en: `${bagsPost} per post, ${bagsStrong} per gate or corner post`,
      }),
      ...gateList.map((g) => line(g.wide ? WIDE_GATE[type] : GATE[type], g.count, { es: `Puerta de ${fmt(g.width)} pies`, en: `${fmt(g.width)} ft gate` })),
      check("pool_gates")
        ? line("fence_pool_gate_kit", gateCount, { es: "1 juego por puerta, para cumplir con el código de piscina", en: "1 set per gate, for pool code" })
        : line("fence_gate_hardware", walkGates + (type === "farm" ? wideGates : 0), { es: "1 juego por puerta", en: "1 set per gate" }),
      check("pool_gates") || type === "farm" ? null : line("fence_gate_hardware_wide", wideGates, { es: "1 juego por puerta doble", en: "1 set per double gate" }),
      line(LABOR[type], fenceFeet + gateFeet, { es: "Todo el largo, con puertas", en: "Full length, gates included" }),
      line("fence_labor_gate", walkGates, { es: "Por puerta", en: "Per gate" }),
      line("fence_labor_gate_wide", wideGates, { es: "Por puerta doble", en: "Per double gate" }),
      check("remove_old") ? line("fence_removal_ft", length, { es: "Todo el largo", en: "Full length" }) : null,
    );

    const result = lines(...out);
    return {
      numbers,
      summary: result.length && length <= 0
        ? { es: `${name.es}: solo puertas, falta el largo de la cerca`, en: `${name.en}: gates only, no fence length yet` }
        : result.length
        ? {
            es: `${name.es}: ${main.es}, ${posts} postes, ${concreteBags} bolsas de concreto`,
            en: `${name.en}: ${main.en}, ${posts} posts, ${concreteBags} bags of concrete`,
          }
        : { es: "", en: "" },
      lines: result,
    };
  },
};

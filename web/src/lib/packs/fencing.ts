import { fmt, lines, type Pack } from "./types.ts";

export const fencing: Pack = {
  id: "fencing",
  trade: "fencing",
  es: "Cerca",
  en: "Fence",
  materials: {
    fence_panel_wood: { es: "Panel de cerca de madera", en: "Wood fence panel", kind: "material", cents: 6500 },
    fence_panel_vinyl: { es: "Panel de cerca de vinil", en: "Vinyl fence panel", kind: "material", cents: 14000 },
    fence_post_wood: { es: "Poste de madera 4x4", en: "4x4 wood post", kind: "material", cents: 1800 },
    fence_post_vinyl: { es: "Poste de vinil", en: "Vinyl post", kind: "material", cents: 4500 },
    fence_gate_post: { es: "Poste de puerta (reforzado)", en: "Gate post (heavy duty)", kind: "material", cents: 3500 },
    fence_gate: { es: "Puerta de cerca", en: "Fence gate", kind: "material", cents: 12000 },
    fence_gate_hardware: { es: "Herrajes de puerta (bisagras y pestillo)", en: "Gate hardware (hinges and latch)", kind: "material", cents: 3500 },
    fence_concrete_bag: { es: "Concreto de fraguado rápido (bolsa de 50 lb)", en: "Fast-setting concrete (50 lb bag)", kind: "material", cents: 800 },
    fence_bracket: { es: "Soporte para panel", en: "Panel bracket", kind: "material", cents: 250 },
    fence_screws_box: { es: "Caja de tornillos para exterior", en: "Box of exterior screws", kind: "material", cents: 1200 },
    fence_labor_ft: { es: "Instalación de cerca (por pie lineal)", en: "Fence installation (per linear ft)", kind: "labor", cents: 1500 },
    fence_labor_gate: { es: "Instalación de puerta", en: "Gate installation", kind: "labor", cents: 7500 },
    fence_removal_ft: { es: "Quitar cerca vieja (por pie lineal)", en: "Old fence removal (per linear ft)", kind: "labor", cents: 500 },
  },
  settings: {
    fence_bags_per_post: { es: "Bolsas de concreto por poste", en: "Concrete bags per post", value: 2 },
    fence_bags_per_gate_post: { es: "Bolsas de concreto por poste de puerta", en: "Concrete bags per gate post", value: 3 },
    fence_brackets_per_panel: { es: "Soportes por panel", en: "Brackets per panel", value: 4 },
    fence_panels_per_screw_box: { es: "Paneles por caja de tornillos", en: "Panels per box of screws", value: 10 },
    fence_extra_panels_percent: { es: "Paneles de repuesto (%)", en: "Spare panels (%)", value: 5 },
  },
  fields: [
    { id: "linear_feet", type: "number", value: null, placeholder: "200", es: "Largo total con puertas (pies lineales)", en: "Total length with gates (linear ft)" },
    { id: "panel_width", type: "number", value: 8, es: "Ancho del panel (pies)", en: "Panel width (ft)" },
    {
      id: "material", type: "choice", value: "wood", es: "Material", en: "Material",
      options: [{ value: "wood", es: "Madera", en: "Wood" }, { value: "vinyl", es: "Vinil", en: "Vinyl" }],
    },
    { id: "gates", type: "number", value: 0, es: "Puertas", en: "Gates" },
    { id: "gate_width", type: "number", value: 4, es: "Ancho de puerta (pies)", en: "Gate width (ft)" },
    { id: "wide_gates", type: "number", value: 0, es: "Puertas anchas (para carro)", en: "Wide gates (driveway)" },
    { id: "wide_gate_width", type: "number", value: 10, es: "Ancho de puerta ancha (pies)", en: "Wide gate width (ft)" },
    {
      id: "runs", type: "number", value: 1, es: "Tramos separados", en: "Separate runs",
      help: { es: "Partes de cerca que no se tocan entre sí. Las esquinas no cuentan.", en: "Stretches of fence that don't touch each other. Corners don't count." },
    },
    { id: "remove_old", type: "check", value: false, es: "Quitar cerca vieja", en: "Remove old fence" },
  ],
  compute: ({ num, text, check, rule, line }) => {
    const gateList = [
      { width: num("gate_width"), count: Math.floor(num("gates")) },
      { width: num("wide_gate_width"), count: Math.floor(num("wide_gates")) },
    ].filter((g) => g.width > 0 && g.count > 0);
    const gateCount = gateList.reduce((n, g) => n + g.count, 0);
    const gateFeet = gateList.reduce((n, g) => n + g.width * g.count, 0);
    const length = num("linear_feet");
    const fenceFeet = Math.max(0, length - gateFeet);
    const panelWidth = num("panel_width") || 8;
    const panels = Math.ceil(Math.round((fenceFeet / panelWidth) * 100) / 100);
    const extraPanels = panels > 0 ? Math.ceil((panels * rule("fence_extra_panels_percent")) / 100) : 0;
    const runs = Math.max(1, Math.floor(num("runs") || 1));
    // Each straight stretch needs one more post than it has openings.
    const sections = panels + gateCount;
    const posts = sections > 0 ? sections + runs : 0;
    const gatePosts = Math.min(posts, gateCount * 2);
    const linePosts = posts - gatePosts;
    const bagsPost = rule("fence_bags_per_post");
    const bagsGate = rule("fence_bags_per_gate_post");
    const concreteBags = Math.ceil(linePosts * bagsPost + gatePosts * bagsGate);
    const perPanel = rule("fence_brackets_per_panel");
    const perBox = Math.max(1, rule("fence_panels_per_screw_box"));
    const vinyl = text("material") === "vinyl";

    return {
      numbers: { gateFeet, fenceFeet, panels, extraPanels, gateCount, posts, gatePosts, linePosts, concreteBags },
      summary: {
        es: `${panels + extraPanels} paneles, ${posts} postes, ${concreteBags} bolsas de concreto`,
        en: `${panels + extraPanels} panels, ${posts} posts, ${concreteBags} bags of concrete`,
      },
      lines: lines(
        line(vinyl ? "fence_panel_vinyl" : "fence_panel_wood", panels + extraPanels, {
          es: `${fmt(fenceFeet)} pies de cerca ÷ ${fmt(panelWidth)} pies = ${panels} paneles${extraPanels ? ` + ${extraPanels} de repuesto` : ""}`,
          en: `${fmt(fenceFeet)} ft of fence ÷ ${fmt(panelWidth)} ft = ${panels} panels${extraPanels ? ` + ${extraPanels} spare` : ""}`,
        }),
        line(vinyl ? "fence_post_vinyl" : "fence_post_wood", linePosts, {
          es: `${posts} postes en total, menos ${gatePosts} de puerta`,
          en: `${posts} posts in total, minus ${gatePosts} gate posts`,
        }),
        line("fence_gate_post", gatePosts, { es: "2 por puerta", en: "2 per gate" }),
        line("fence_concrete_bag", concreteBags, {
          es: `${bagsPost} por poste, ${bagsGate} por poste de puerta`,
          en: `${bagsPost} per post, ${bagsGate} per gate post`,
        }),
        line("fence_bracket", panels * perPanel, { es: `${perPanel} por panel`, en: `${perPanel} per panel` }),
        line("fence_screws_box", panels > 0 ? Math.ceil(panels / perBox) : 0, {
          es: `1 caja por cada ${perBox} paneles`,
          en: `1 box per ${perBox} panels`,
        }),
        ...gateList.map((g) => line("fence_gate", g.count, { es: `Puerta de ${fmt(g.width)} pies`, en: `${fmt(g.width)} ft gate` })),
        line("fence_gate_hardware", gateCount, { es: "1 juego por puerta", en: "1 set per gate" }),
        line("fence_labor_ft", fenceFeet + gateFeet, { es: "Todo el largo, con puertas", en: "Full length, gates included" }),
        line("fence_labor_gate", gateCount, { es: "Por puerta", en: "Per gate" }),
        check("remove_old") ? line("fence_removal_ft", length, { es: "Todo el largo", en: "Full length" }) : null,
      ),
    };
  },
};

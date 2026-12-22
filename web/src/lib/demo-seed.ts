// Sample data for a demo business: a painting company that also does decks, drywall and floors.
// Pure data, so it can be tested without a database. Dates are "days ago".

export type SeedLine = { kind: "labor" | "material" | "other"; es: string; en: string; qty: number; cents: number };
export type SeedCustomer = {
  key: string; name: string; phone: string; email: string; address: string;
  language: "en" | "es"; source: string; sinceDays: number;
};
export type SeedEstimate = {
  key: string; customer: string; title: string; message: string; lines: SeedLine[];
  /** The title in the language the customer doesn't use, so the demo reads right in both. */
  otherTitle: string;
  /** Days ago it was sent. */
  sentDays: number;
  status: "sent" | "accepted" | "declined";
  viewed: boolean;
  /** Days ago the customer answered. */
  answeredDays?: number;
};
export type SeedInvoice = {
  estimate: string;
  kind: "full" | "deposit";
  /** For a deposit: the part paid up front, in cents. */
  depositCents?: number;
  createdDays: number;
  paid?: { days: number; method: "card" | "bank" | "cash" | "check" | "zelle" | "venmo" };
};
export type SeedNote = { customer: string; body: string; days: number };

export const DEMO_TRADES = ["painting", "drywall", "decks", "flooring", "pressure_washing", "tile", "handyman"];

const L = (kind: SeedLine["kind"], es: string, en: string, qty: number, dollars: number): SeedLine =>
  ({ kind, es, en, qty, cents: Math.round(dollars * 100) });

export const DEMO_CUSTOMERS: SeedCustomer[] = [
  { key: "sarah", name: "Sarah Mitchell", phone: "(914) 555-0142", email: "sarah.mitchell@example.com", address: "14 Oak Ridge Rd, Scarsdale, NY 10583", language: "en", source: "referral", sinceDays: 30 },
  { key: "david", name: "David Chen", phone: "(914) 555-0199", email: "dchen@example.com", address: "220 Palmer Ave, Larchmont, NY 10538", language: "en", source: "google", sinceDays: 20 },
  { key: "linda", name: "Linda Romano", phone: "(914) 555-0113", email: "linda.romano@example.com", address: "7 Birch Ln, White Plains, NY 10605", language: "en", source: "facebook", sinceDays: 9 },
  { key: "james", name: "James Carter", phone: "(914) 555-0175", email: "jcarter@example.com", address: "41 Elm St, Rye, NY 10580", language: "en", source: "repeat", sinceDays: 200 },
  { key: "emily", name: "Emily Park", phone: "(914) 555-0128", email: "emily.park@example.com", address: "3 Hillside Ct, Mamaroneck, NY 10543", language: "en", source: "nextdoor", sinceDays: 6 },
  { key: "karen", name: "Karen Walsh", phone: "(914) 555-0164", email: "karen.walsh@example.com", address: "88 Pelham Rd, New Rochelle, NY 10805", language: "en", source: "sign", sinceDays: 28 },
  { key: "rosa", name: "Rosa Hernández", phone: "(914) 555-0151", email: "", address: "12 Grace Church St, Port Chester, NY 10573", language: "es", source: "referral", sinceDays: 3 },
];

const msgEn = "Thank you for the opportunity. This includes all prep, materials and cleanup. Let us know if you have any questions.";
const msgEs = "Gracias por la oportunidad. Incluye materiales, mano de obra y limpieza.";

/** Both language versions of a sample estimate, like the ones kept for a real one. */
export function demoTexts(e: SeedEstimate, customerLang: "en" | "es") {
  const side = (lang: "en" | "es") => ({
    title: lang === customerLang ? e.title : e.otherTitle,
    message: lang === "es" ? msgEs : msgEn,
    lines: e.lines.map((l) => l[lang]),
  });
  return { es: side("es"), en: side("en") };
}

export const DEMO_ESTIMATES: SeedEstimate[] = [
  {
    key: "emily_ext", customer: "emily", title: "Exterior painting, 2-story house", otherTitle: "Pintura exterior, casa de 2 pisos", message: msgEn,
    lines: [
      L("labor", "Lavar a presión la casa", "Pressure wash house exterior", 1, 450),
      L("labor", "Raspar, resanar y calafatear", "Scrape, patch and caulk", 1, 650),
      L("material", "Primer exterior (galón)", "Exterior primer (gallon)", 10, 32),
      L("material", "Pintura exterior (galón)", "Exterior paint (gallon)", 16, 55),
      L("labor", "Pintura exterior, mano de obra (pie²)", "Exterior painting labor (sq ft)", 1500, 2),
      L("labor", "Molduras y puertas", "Trim, doors and shutters", 1, 900),
    ],
    sentDays: 4, status: "sent", viewed: true,
  },
  {
    key: "david_int", customer: "david", title: "Living room, dining room and hallway", otherTitle: "Sala, comedor y pasillo", message: msgEn,
    lines: [
      L("material", "Pintura (galón)", "Paint (gallon)", 6, 50),
      L("material", "Cinta, lonas y rodillos", "Tape, drop cloths and rollers", 1, 75),
      L("labor", "Pintura, mano de obra (pie²)", "Painting labor (sq ft)", 650, 2),
      L("labor", "Preparación y limpieza (por cuarto)", "Prep and cleanup (per room)", 3, 75),
    ],
    sentDays: 6, status: "sent", viewed: false,
  },
  {
    key: "rosa_bath", customer: "rosa", title: "Baño: azulejo y pintura", otherTitle: "Bathroom: tile and paint", message: msgEs,
    lines: [
      L("labor", "Quitar azulejo viejo", "Remove old tile", 60, 3),
      L("material", "Azulejo (pie²)", "Tile (sq ft)", 66, 6),
      L("labor", "Instalar azulejo (pie²)", "Tile installation (sq ft)", 60, 12),
      L("labor", "Pintar el baño", "Paint bathroom", 1, 450),
    ],
    sentDays: 2, status: "sent", viewed: true,
  },
  {
    key: "linda_cab", customer: "linda", title: "Kitchen cabinets", otherTitle: "Gabinetes de cocina", message: msgEn,
    lines: [
      L("labor", "Quitar puertas, lijar y desengrasar", "Remove doors, sand and degrease", 1, 900),
      L("material", "Primer y esmalte para gabinetes", "Cabinet primer and enamel", 1, 300),
      L("labor", "Pintar gabinetes (puertas y marcos)", "Paint cabinet doors and boxes", 1, 2000),
    ],
    sentDays: 7, status: "accepted", viewed: true, answeredDays: 5,
  },
  {
    key: "sarah_rooms", customer: "sarah", title: "3 bedrooms with ceilings", otherTitle: "3 cuartos con techos", message: msgEn,
    lines: [
      L("material", "Pintura (galón)", "Paint (gallon)", 9, 50),
      L("material", "Cinta, lonas, rodillos y masilla", "Tape, drop cloths, rollers and patching", 1, 120),
      L("labor", "Pintar paredes y techos, mano de obra (pie²)", "Walls and ceilings painting labor (sq ft)", 850, 2),
      L("labor", "Preparación y limpieza (por cuarto)", "Prep and cleanup (per room)", 3, 75),
    ],
    sentDays: 12, status: "accepted", viewed: true, answeredDays: 10,
  },
  {
    key: "karen_rooms", customer: "karen", title: "2 bedrooms and trim", otherTitle: "2 cuartos y molduras", message: msgEn,
    lines: [
      L("material", "Pintura (galón)", "Paint (gallon)", 5, 50),
      L("labor", "Pintura, mano de obra (pie²)", "Painting labor (sq ft)", 300, 2),
      L("labor", "Molduras, puertas y marcos", "Trim, doors and frames", 1, 300),
    ],
    sentDays: 27, status: "accepted", viewed: true, answeredDays: 25,
  },
  {
    key: "james_ext", customer: "james", title: "Exterior painting and trim", otherTitle: "Pintura exterior y molduras", message: msgEn,
    lines: [
      L("labor", "Lavar, raspar y resanar", "Wash, scrape and patch", 1, 900),
      L("material", "Pintura exterior (galón)", "Exterior paint (gallon)", 18, 55),
      L("labor", "Pintura exterior, mano de obra (pie²)", "Exterior painting labor (sq ft)", 1600, 2),
      L("labor", "Molduras", "Trim", 1, 610),
    ],
    sentDays: 22, status: "accepted", viewed: true, answeredDays: 20,
  },
  {
    key: "david_deck", customer: "david", title: "New wood deck, 12 x 16 ft", otherTitle: "Deck de madera nuevo, 12 x 16 pies", message: msgEn,
    lines: [
      L("material", "Madera tratada, tornillería y concreto", "Pressure-treated lumber, hardware and concrete", 1, 3200),
      L("labor", "Construir deck (pie²)", "Deck construction (sq ft)", 192, 16),
    ],
    sentDays: 19, status: "declined", viewed: true, answeredDays: 15,
  },
  {
    key: "david_stain", customer: "david", title: "Deck wash and stain", otherTitle: "Lavar y teñir el deck", message: msgEn,
    lines: [
      L("labor", "Lavar deck a presión (pie²)", "Deck pressure wash (sq ft)", 300, 1),
      L("material", "Sellador para deck (galón)", "Deck stain (gallon)", 5, 45),
      L("labor", "Sellar deck (pie²)", "Deck staining (sq ft)", 300, 0.75),
    ],
    sentDays: 18, status: "accepted", viewed: true, answeredDays: 17,
  },
  {
    key: "james_drywall", customer: "james", title: "Drywall patch and repaint", otherTitle: "Reparar drywall y pintar", message: msgEn,
    lines: [
      L("labor", "Resanar drywall", "Drywall patch and repair", 1, 180),
      L("labor", "Pintar la pared", "Repaint wall", 1, 120),
    ],
    sentDays: 41, status: "accepted", viewed: true, answeredDays: 40,
  },
];

export const DEMO_INVOICES: SeedInvoice[] = [
  { estimate: "linda_cab", kind: "deposit", depositCents: 160000, createdDays: 4 },
  { estimate: "sarah_rooms", kind: "deposit", depositCents: 125000, createdDays: 9, paid: { days: 6, method: "card" } },
  { estimate: "karen_rooms", kind: "full", createdDays: 16 },
  { estimate: "james_ext", kind: "full", createdDays: 12, paid: { days: 10, method: "check" } },
  { estimate: "david_stain", kind: "full", createdDays: 14, paid: { days: 13, method: "zelle" } },
  { estimate: "james_drywall", kind: "full", createdDays: 38, paid: { days: 38, method: "cash" } },
];

export const DEMO_NOTES: SeedNote[] = [
  { customer: "sarah", body: "Quiere el mismo color (Agreeable Gray) en el pasillo. Darle precio al terminar los cuartos.", days: 2 },
  { customer: "emily", body: "Vecina de Sarah. Quiere empezar en primavera, antes de mayo.", days: 4 },
  { customer: "rosa", body: "Prefiere WhatsApp. Habla español.", days: 3 },
];

/** Sample WhatsApp chats, already translated: the customer writes English, the owner reads Spanish. Minutes ago. */
export type SeedChatMessage = { dir: "in" | "out"; es: string; en: string; minutes: number; status?: "read" | "delivered" };
export const DEMO_CHATS: { customer: string; unread: number; messages: SeedChatMessage[] }[] = [
  {
    customer: "sarah", unread: 1,
    messages: [
      { dir: "out", status: "read", minutes: 2 * 1440 + 90,
        es: "Hola Sarah, ya terminamos los 3 cuartos. ¿Quiere que pintemos también el pasillo?",
        en: "Hi Sarah, we finished the 3 bedrooms. Would you like us to paint the hallway too?" },
      { dir: "in", minutes: 2 * 1440 + 60,
        en: "They look amazing, thank you! Yes, same color (Agreeable Gray). How much would the hallway be?",
        es: "¡Quedaron increíbles, gracias! Sí, el mismo color (Agreeable Gray). ¿Cuánto costaría el pasillo?" },
      { dir: "out", status: "read", minutes: 2 * 1440 + 30,
        es: "Le mando el precio mañana. Serían 2 días de trabajo.",
        en: "I'll send you the price tomorrow. It would be 2 days of work." },
      { dir: "in", minutes: 45,
        en: "Perfect. Could you start after the 5th? We're away until then.",
        es: "Perfecto. ¿Podrían empezar después del 5? Estamos fuera hasta entonces." },
    ],
  },
  {
    customer: "emily", unread: 1,
    messages: [
      { dir: "in", minutes: 3 * 60,
        en: "Hi! I saw the estimate. Does the price include both colors, the siding and the trim?",
        es: "¡Hola! Vi el presupuesto. ¿El precio incluye los dos colores, las paredes de afuera y las molduras?" },
    ],
  },
];

export const lineTotal = (lines: SeedLine[]) => lines.reduce((s, l) => s + Math.round(l.qty * l.cents), 0);

/**
 * Keeps the sample money of "this month" inside the current month, whatever day the demo is opened,
 * so "Tu negocio" always has numbers. Anything still waiting keeps its real age for "Para hoy".
 */
export function fitDays(days: number, now = new Date()): number {
  const dayOfMonth = now.getDate();
  return days <= 16 ? Math.min(days, Math.max(0, dayOfMonth - 1)) : days;
}

/** The demo crew: on the roster without the app (no login), so jobs can be assigned. */
export type SeedCrew = { key: string; name: string; phone: string; role: "crew_lead" | "worker"; hourlyCents: number; dayCents?: number };
export const DEMO_CREW: SeedCrew[] = [
  { key: "miguel", name: "Miguel Torres", phone: "(914) 555-0181", role: "crew_lead", hourlyCents: 3000 },
  { key: "jose", name: "José Ramírez", phone: "(914) 555-0187", role: "worker", hourlyCents: 0, dayCents: 18000 },
];

/** Jobs on the calendar. `day` is days from today (negative = past), so the demo always has today's work. */
export type SeedJob = {
  key: string; customer: string; estimate?: string; title: string; day: number; days: number;
  start: string | null; crew: string[]; status: "scheduled" | "started" | "done"; notes?: string;
};
export const DEMO_JOBS: SeedJob[] = [
  { key: "sarah", customer: "sarah", estimate: "sarah_rooms", title: "3 cuartos con techos", day: -1, days: 3, start: "08:00", crew: ["miguel", "jose"], status: "started",
    notes: "Color: Agreeable Gray (SW 7029). Cubrir los pisos de madera. La señora trabaja desde casa: no música alta." },
  { key: "rosa", customer: "rosa", title: "Visita para medir el baño", day: 0, days: 1, start: "16:00", crew: [], status: "scheduled" },
  { key: "linda", customer: "linda", estimate: "linda_cab", title: "Gabinetes de cocina", day: 2, days: 2, start: "08:30", crew: ["miguel"], status: "scheduled",
    notes: "Quitar las puertas el primer día. Pintura: Benjamin Moore Advance, blanco." },
  { key: "james", customer: "james", estimate: "james_ext", title: "Pintura exterior y molduras", day: -18, days: 4, start: "08:00", crew: ["miguel", "jose"], status: "done" },
  { key: "karen", customer: "karen", estimate: "karen_rooms", title: "2 cuartos y molduras", day: -22, days: 2, start: "08:00", crew: ["jose"], status: "done" },
];

/** Store receipts on the demo jobs (days from the job's first day), so profit per job has real numbers. */
export const DEMO_EXPENSES: { job: string; vendor: string; category: "materials" | "gas" | "equipment" | "dump"; dollars: number; dayOffset: number }[] = [
  { job: "sarah", vendor: "Sherwin-Williams", category: "materials", dollars: 412.37, dayOffset: 0 },
  { job: "sarah", vendor: "Shell", category: "gas", dollars: 58.2, dayOffset: 0 },
  { job: "james", vendor: "Benjamin Moore", category: "materials", dollars: 968.55, dayOffset: 0 },
  { job: "james", vendor: "Home Depot", category: "equipment", dollars: 145, dayOffset: 1 },
  { job: "karen", vendor: "Sherwin-Williams", category: "materials", dollars: 236.9, dayOffset: 0 },
];

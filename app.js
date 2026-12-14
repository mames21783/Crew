/* Clickable demo: Spanish-first business app for landscaping & cleaning crews.
   Everything is fake data stored in the browser. No real money moves. */
(function () {
  "use strict";

  const CFG = window.APP_CONFIG || {};
  const BRAND = CFG.brandName || "Cuadrix";
  const BIZ = (CFG.demoBusiness && CFG.demoBusiness.name) || "López Landscaping & Cleaning";
  const OWNER = (CFG.demoBusiness && CFG.demoBusiness.owner) || "Carlos";
  const BIZ_PHONE = (CFG.demoBusiness && CFG.demoBusiness.phone) || "(914) 555-0187";
  const STORE_KEY = "crew-demo-v1";

  document.title = BRAND + " — Demo";
  if (CFG.primaryColor) document.documentElement.style.setProperty("--brand", CFG.primaryColor);

  /* ---------------- Text for the owner's screens ---------------- */
  const T = {
    es: {
      tabHome: "Inicio", tabEstimate: "Estimar", tabMessages: "Mensajes", tabMoney: "Cobros",
      morning: "Buenos días", afternoon: "Buenas tardes", evening: "Buenas noches",
      todayJobs: "Trabajos de hoy", toCollect: "Por cobrar", collectedWeek: "Cobrado (semana)",
      jobsToday: "trabajos hoy", newEstimate: "Nuevo estimado", newEstimateSub: "Habla en español",
      collect: "Cobrar", messages: "Mensajes", schedule: "Agenda de hoy",
      scheduled: "Programado", onTheWay: "En camino", inProgress: "Trabajando", done: "Terminado",
      crew: "Cuadrilla", weekly: "Semanal", biweekly: "Cada 2 semanas", monthly: "Mensual", oneTime: "Una vez",
      estimateTitle: "Estimado con IA", estimateIntro: "Describe el trabajo en español, como se lo dirías a un compañero. La IA escribe un estimado profesional en inglés para tu cliente.",
      tapToTalk: "Toca para hablar", listening: "Escuchando… toca para parar", orType: "o escribe aquí",
      placeholder: "Ej: Cortar el césped y las orillas, poner 4 yardas de mulch en el frente, cada semana",
      examples: "Ejemplos", customer: "Cliente", generate: "Crear estimado", aiWorking: "La IA está preparando tu estimado",
      aiStep1: "Entendiendo el trabajo…", aiStep2: "Calculando precios…", aiStep3: "Escribiendo en inglés profesional…",
      whatAiUnderstood: "Lo que entendió la IA", tapPrice: "Toca un precio para cambiarlo",
      customerSees: "Tu cliente lo recibe así, en inglés", sendEstimate: "Enviar estimado por texto",
      makeInvoice: "Convertir en factura", startOver: "Empezar otro", total: "Total", addLine: "Agregar",
      estimateSent: "Estimado enviado por texto a", needDescription: "Primero describe el trabajo",
      noMic: "Tu teléfono no permite dictado aquí. Escribimos un ejemplo por ti.",
      micDenied: "Permite el micrófono para dictar, o escribe el trabajo.",
      viewChat: "Ver conversación",
      chatHint: "Escribe en español. Tu cliente lo recibe en inglés.", chatHintCustomer: "Customer types in English. You read it in Spanish.",
      write: "Escribe un mensaje…", writeCustomer: "Type a reply as the customer…",
      ownerView: "Mi vista", customerView: "Vista del cliente", theyRead: "El cliente lee", original: "Original en inglés",
      translating: "Traduciendo…", translationOff: "Sin conexión: se envía sin traducir",
      quick1: "Vamos en camino", quick2: "Ya terminamos", quick3: "Su factura está lista", quick4: "Cambio por lluvia",
      money: "Cobros", all: "Todas", unpaid: "Pendientes", paid: "Pagadas", overdue: "Vencida", pending: "Pendiente", paidLabel: "Pagada",
      collectedMonth: "Cobrado (mes)", cashShare: "En efectivo",
      invoice: "Factura", sendPayLink: "Enviar enlace de pago", customerPaysCard: "Simular: el cliente paga con tarjeta",
      markPaid: "Marcar como pagada", howPaid: "¿Cómo te pagaron?", howPaidSub: "Se guarda en tus registros y el cliente recibe un recibo en inglés.",
      cash: "Efectivo", check: "Cheque", zelle: "Zelle", venmo: "Venmo", card: "Tarjeta",
      checkNumber: "Número de cheque (opcional)", confirmPaid: "Confirmar pago de", receiptSent: "Recibo enviado al cliente",
      viewReceipt: "Ver recibo", paidWith: "Pagado con", autopay: "Cobro automático", autopayOn: "Tarjeta guardada: se cobra solo después de cada visita",
      payLinkSent: "Enlace de pago enviado a", back: "Atrás", close: "Cerrar",
      jobDetails: "Detalles del trabajo", address: "Dirección", service: "Servicio", price: "Precio", notes: "Notas",
      notifyOnWay: "Avisar: vamos en camino", markDone: "Marcar terminado", startJob: "Empezar trabajo",
      createInvoice: "Crear factura y cobrar", invoiceCreated: "Factura creada", jobDone: "Trabajo terminado",
      openInvoice: "Ver factura", directions: "Cómo llegar",
      settings: "Ajustes", language: "Idioma", resetDemo: "Reiniciar demo", resetDone: "Demo reiniciado",
      demoNote: "Demostración con datos de ejemplo. No se mueve dinero real.",
      aboutDemo: "Esto es una demostración. Los clientes, precios y pagos son de ejemplo.",
      deposit: "Depósito a tu banco en 2 días hábiles", fee: "Comisión",
      youGet: "Recibes", noMessages: "Sin mensajes todavía", newCustomerMsg: "Nuevo",
      estimateFor: "Estimado para", frequency: "Frecuencia", hours: "horas aprox.",
      collectSheet: "¿A quién quieres cobrar?", nothingToCollect: "No hay facturas pendientes. ¡Todo cobrado!",
      onWaySent: "Mensaje enviado en inglés a", today: "Hoy",
    },
    en: {
      tabHome: "Home", tabEstimate: "Estimate", tabMessages: "Messages", tabMoney: "Payments",
      morning: "Good morning", afternoon: "Good afternoon", evening: "Good evening",
      todayJobs: "Today's jobs", toCollect: "To collect", collectedWeek: "Collected (week)",
      jobsToday: "jobs today", newEstimate: "New estimate", newEstimateSub: "Speak in Spanish",
      collect: "Collect", messages: "Messages", schedule: "Today's schedule",
      scheduled: "Scheduled", onTheWay: "On the way", inProgress: "Working", done: "Done",
      crew: "Crew", weekly: "Weekly", biweekly: "Every 2 weeks", monthly: "Monthly", oneTime: "One time",
      estimateTitle: "AI estimate", estimateIntro: "Describe the job in Spanish, the way you'd tell a coworker. AI writes a professional English estimate for your customer.",
      tapToTalk: "Tap to talk", listening: "Listening… tap to stop", orType: "or type here",
      placeholder: "E.g.: Cortar el césped y las orillas, poner 4 yardas de mulch en el frente, cada semana",
      examples: "Examples", customer: "Customer", generate: "Create estimate", aiWorking: "AI is preparing your estimate",
      aiStep1: "Understanding the job…", aiStep2: "Calculating prices…", aiStep3: "Writing professional English…",
      whatAiUnderstood: "What the AI understood", tapPrice: "Tap a price to change it",
      customerSees: "Your customer gets this, in English", sendEstimate: "Text estimate to customer",
      makeInvoice: "Turn into invoice", startOver: "Start another", total: "Total", addLine: "Add",
      estimateSent: "Estimate texted to", needDescription: "Describe the job first",
      noMic: "This phone doesn't allow dictation here. We typed an example for you.",
      micDenied: "Allow the microphone to dictate, or type the job.",
      viewChat: "View conversation",
      chatHint: "Write in Spanish. Your customer gets English.", chatHintCustomer: "Customer types in English. You read it in Spanish.",
      write: "Write a message…", writeCustomer: "Type a reply as the customer…",
      ownerView: "My view", customerView: "Customer's view", theyRead: "Customer reads", original: "Original in English",
      translating: "Translating…", translationOff: "Offline: sent without translation",
      quick1: "On our way", quick2: "All done", quick3: "Invoice is ready", quick4: "Rain delay",
      money: "Payments", all: "All", unpaid: "Unpaid", paid: "Paid", overdue: "Overdue", pending: "Unpaid", paidLabel: "Paid",
      collectedMonth: "Collected (month)", cashShare: "In cash",
      invoice: "Invoice", sendPayLink: "Text payment link", customerPaysCard: "Simulate: customer pays by card",
      markPaid: "Mark as paid", howPaid: "How were you paid?", howPaidSub: "Saved to your records, and the customer gets an English receipt.",
      cash: "Cash", check: "Check", zelle: "Zelle", venmo: "Venmo", card: "Card",
      checkNumber: "Check number (optional)", confirmPaid: "Confirm payment of", receiptSent: "Receipt sent to customer",
      viewReceipt: "View receipt", paidWith: "Paid with", autopay: "Autopay", autopayOn: "Card on file: charged automatically after each visit",
      payLinkSent: "Payment link texted to", back: "Back", close: "Close",
      jobDetails: "Job details", address: "Address", service: "Service", price: "Price", notes: "Notes",
      notifyOnWay: "Text: we're on our way", markDone: "Mark done", startJob: "Start job",
      createInvoice: "Create invoice & collect", invoiceCreated: "Invoice created", jobDone: "Job done",
      openInvoice: "View invoice", directions: "Directions",
      settings: "Settings", language: "Language", resetDemo: "Reset demo", resetDone: "Demo reset",
      demoNote: "Demo with sample data. No real money moves.",
      aboutDemo: "This is a demo. Customers, prices and payments are samples.",
      deposit: "Deposited to your bank in 2 business days", fee: "Fee",
      youGet: "You get", noMessages: "No messages yet", newCustomerMsg: "New",
      estimateFor: "Estimate for", frequency: "Frequency", hours: "hours approx.",
      collectSheet: "Who do you want to collect from?", nothingToCollect: "No unpaid invoices. All collected!",
      onWaySent: "Message sent in English to", today: "Today",
    },
  };

  /* ---------------- Service catalog (Spanish for owner, English for customer) ---------------- */
  const SERVICES = {
    mow:      { es: "Corte de césped", en: "Lawn mowing", price: 55 },
    edge:     { es: "Orillas y bordes", en: "Edging & string trimming", price: 20 },
    blow:     { es: "Soplar y limpiar", en: "Blow-off of walkways & driveway", price: 0 },
    mulch:    { es: "Mulch instalado", en: "Mulch installation", unitEs: "yarda", unitEn: "cu. yd", price: 85 },
    leaves:   { es: "Limpieza de hojas", en: "Leaf cleanup & haul-away", price: 175 },
    shrubs:   { es: "Poda de arbustos", en: "Shrub & hedge trimming", price: 120 },
    weeds:    { es: "Quitar maleza", en: "Weeding & bed maintenance", price: 65 },
    gutters:  { es: "Limpieza de canaletas", en: "Gutter cleaning", price: 140 },
    spring:   { es: "Limpieza de primavera", en: "Spring yard cleanup", price: 250 },
    house:    { es: "Limpieza de casa", en: "Standard house cleaning", price: 150 },
    deep:     { es: "Limpieza profunda", en: "Deep cleaning", price: 280 },
    moveout:  { es: "Limpieza de mudanza", en: "Move-out cleaning", price: 320 },
    office:   { es: "Limpieza de oficina", en: "Office cleaning", price: 180 },
    baths:    { es: "Baños (detalle)", en: "Bathroom detail", unitEs: "baño", unitEn: "bath", price: 30 },
    windows:  { es: "Ventanas por dentro", en: "Interior window cleaning", unitEs: "ventana", unitEn: "window", price: 8 },
    oven:     { es: "Horno por dentro", en: "Inside oven cleaning", price: 40 },
    fridge:   { es: "Refrigerador por dentro", en: "Inside refrigerator cleaning", price: 40 },
    labor:    { es: "Mano de obra", en: "Labor", unitEs: "hora", unitEn: "hr", price: 45 },
  };

  const FREQ = {
    weekly:   { es: "Semanal", en: "Weekly service" },
    biweekly: { es: "Cada 2 semanas", en: "Every-other-week service" },
    monthly:  { es: "Mensual", en: "Monthly service" },
    once:     { es: "Una vez", en: "One-time service" },
  };

  const EXAMPLES = [
    "Cortar el césped y las orillas, poner 4 yardas de mulch en el frente. Cada semana.",
    "Limpieza profunda de una casa de 3 cuartos y 2 baños, incluye horno y refrigerador.",
    "Limpiar las hojas del patio de atrás, podar los arbustos y limpiar las canaletas.",
    "Limpieza de casa cada dos semanas, 2 baños y 12 ventanas.",
  ];

  /* ---------------- Sample phrases (instant translation, works offline) ---------------- */
  const PHRASES = [
    { es: "Buenos días, vamos en camino. Llegamos en unos 15 minutos.", en: "Good morning, we're on our way. We'll arrive in about 15 minutes." },
    { es: "Ya terminamos. ¡Muchas gracias!", en: "We're all done. Thank you very much!" },
    { es: "Su factura está lista. Puede pagar con tarjeta en el enlace.", en: "Your invoice is ready. You can pay by card using the link." },
    { es: "Mañana no podemos ir por la lluvia. ¿Le parece bien el jueves?", en: "We can't come tomorrow because of the rain. Does Thursday work for you?" },
    { es: "Hola", en: "Hello" },
    { es: "Gracias", en: "Thank you" },
    { es: "Sí, claro", en: "Yes, of course" },
    { es: "¿A qué hora le queda bien?", en: "What time works best for you?" },
    { es: "Llegamos tarde por el tráfico, disculpe.", en: "We're running late because of traffic, sorry." },
  ];
  const CUSTOMER_REPLIES = {
    rain:    { en: "Thursday works. Could you also trim the hedges by the driveway?", es: "El jueves está bien. ¿Podrían también podar los arbustos junto a la entrada?" },
    pay:     { en: "Got it, I'll pay it tonight. Thanks!", es: "Entendido, la pago esta noche. ¡Gracias!" },
    onway:   { en: "Great, the side gate is unlocked.", es: "Perfecto, la puerta del costado está abierta." },
    done:    { en: "Looks amazing, thank you!", es: "Se ve increíble, ¡gracias!" },
    estimate:{ en: "This looks good. When can you start?", es: "Se ve bien. ¿Cuándo pueden empezar?" },
    generic: { en: "Sounds good, thank you!", es: "Me parece bien, ¡gracias!" },
  };

  /* ---------------- Sample data ---------------- */
  function seed() {
    return {
      lang: "es",
      tab: "home",
      invoiceFilter: "all",
      customers: [
        { id: "c1", name: "Sarah Mitchell", phone: "(914) 555-0142", address: "14 Oak Ridge Rd, Scarsdale", color: "#0ea5e9", autopay: true },
        { id: "c2", name: "David Chen", phone: "(914) 555-0199", address: "220 Palmer Ave, Larchmont", color: "#8b5cf6", autopay: false },
        { id: "c3", name: "Linda Romano", phone: "(914) 555-0113", address: "7 Birch Ln, White Plains", color: "#f97316", autopay: false },
        { id: "c4", name: "James Carter", phone: "(914) 555-0175", address: "41 Elm St, Rye", color: "#ec4899", autopay: false },
        { id: "c5", name: "Emily Park", phone: "(914) 555-0128", address: "3 Hillside Ct, Mamaroneck", color: "#14b8a6", autopay: false },
      ],
      jobs: [
        { id: "j1", cust: "c1", time: "8:00", ampm: "AM", svc: ["mow", "edge"], price: 75, freq: "weekly", crew: "Luis y Pedro", status: "done" },
        { id: "j2", cust: "c3", time: "9:30", ampm: "AM", svc: ["leaves", "shrubs"], price: 295, freq: "once", crew: "Luis y Pedro", status: "inProgress" },
        { id: "j3", cust: "c2", time: "10:00", ampm: "AM", svc: ["house"], price: 150, freq: "biweekly", crew: "María y Rosa", status: "scheduled" },
        { id: "j4", cust: "c5", time: "12:30", ampm: "PM", svc: ["mow", "edge"], price: 70, freq: "weekly", crew: "Luis y Pedro", status: "scheduled" },
        { id: "j5", cust: "c4", time: "2:00", ampm: "PM", svc: ["deep", "oven"], price: 320, freq: "once", crew: "María y Rosa", status: "scheduled" },
      ],
      invoices: [
        { id: "INV-1043", cust: "c1", items: [["mow", 1, 55], ["edge", 1, 20]], date: "Dec 13", status: "paid", method: "card", autopay: true },
        { id: "INV-1042", cust: "c2", items: [["house", 1, 150]], date: "Dec 10", status: "paid", method: "zelle" },
        { id: "INV-1041", cust: "c4", items: [["windows", 15, 8], ["baths", 2, 30]], date: "Dec 2", status: "overdue" },
        { id: "INV-1040", cust: "c3", items: [["gutters", 1, 140], ["leaves", 1, 175]], date: "Dec 9", status: "unpaid" },
        { id: "INV-1039", cust: "c5", items: [["mow", 1, 50], ["edge", 1, 20]], date: "Dec 6", status: "paid", method: "cash" },
        { id: "INV-1038", cust: "c1", items: [["mow", 1, 55], ["edge", 1, 20]], date: "Dec 6", status: "paid", method: "card", autopay: true },
        { id: "INV-1037", cust: "c2", items: [["house", 1, 150]], date: "Nov 26", status: "paid", method: "check" },
      ],
      threads: {
        c3: [
          { from: "them", en: "Hi Carlos, are you still coming this morning? The leaves are piling up!", es: "Hola Carlos, ¿todavía vienen esta mañana? ¡Las hojas se están acumulando!", t: "7:42 AM" },
          { from: "me", es: "Buenos días, vamos en camino. Llegamos en unos 15 minutos.", en: "Good morning, we're on our way. We'll arrive in about 15 minutes.", t: "7:50 AM" },
          { from: "them", en: "Perfect, thank you! Please also check the gutters on the back of the house.", es: "¡Perfecto, gracias! Por favor revisen también las canaletas de la parte de atrás de la casa.", t: "7:51 AM", unread: true },
        ],
        c1: [
          { from: "me", es: "Ya terminamos. ¡Muchas gracias!", en: "We're all done. Thank you very much!", t: "8:55 AM" },
          { from: "them", en: "The lawn looks great as always 🙌", es: "El césped se ve muy bien como siempre 🙌", t: "9:02 AM" },
        ],
        c4: [
          { from: "them", en: "Hi, could you send me the invoice from the window cleaning again? I can't find it.", es: "Hola, ¿me puede mandar otra vez la factura de la limpieza de ventanas? No la encuentro.", t: "Yesterday", unread: true },
        ],
        c2: [
          { from: "them", en: "Can María's crew come at 10 instead of 9 this week?", es: "¿Puede venir la cuadrilla de María a las 10 en vez de las 9 esta semana?", t: "Mon" },
          { from: "me", es: "Sí, claro. Nos vemos a las 10.", en: "Yes, of course. See you at 10.", t: "Mon" },
        ],
      },
      nextInv: 1044,
      nextEst: 2051,
      est: { text: "", cust: "c3", stage: "input", lines: [], freq: "once", hours: 0, id: null, sent: false },
      view: null,
      chatMode: "owner",
      drafts: {},
    };
  }

  let S = load();
  let sheet = null;          // current bottom sheet
  let typingFor = null;      // customer id currently "typing"
  let recognition = null;

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return Object.assign(seed(), JSON.parse(raw));
    } catch (e) {}
    return seed();
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) {}
  }

  /* ---------------- Helpers ---------------- */
  const $app = document.getElementById("app");
  const t = (k) => (T[S.lang] && T[S.lang][k]) || T.es[k] || k;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => "$" + Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const money2 = (n) => "$" + Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const cust = (id) => S.customers.find((c) => c.id === id) || { name: "?", color: "#999", address: "" };
  const initials = (name) => name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  const invTotal = (inv) => inv.items.reduce((s, [, q, p]) => s + q * p, 0);
  const svcName = (key, lang) => (SERVICES[key] ? SERVICES[key][lang || S.lang] || SERVICES[key].es : key);
  const nowTime = () => new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const todayShort = () => new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const todayLong = (lang) => { const d = new Date().toLocaleDateString(lang === "en" ? "en-US" : "es-US", { weekday: "long", month: "long", day: "numeric" }); return d.charAt(0).toUpperCase() + d.slice(1); };
  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  function toast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 2600);
  }

  /* ---------------- "AI" estimate (runs on the phone, no internet needed) ---------------- */
  const NUMWORDS = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20 };
  const NUM = "(\\d+(?:[.,]\\d+)?|" + Object.keys(NUMWORDS).join("|") + ")";
  function toNum(s) { if (!s) return null; return NUMWORDS[s] || parseFloat(s.replace(",", ".")); }
  function qty(text, unitRe) {
    const m = text.match(new RegExp(NUM + "\\s*(?:de\\s+)?" + unitRe));
    return m ? toNum(m[1]) : null;
  }

  function parseJob(raw) {
    const s = norm(raw);
    const lines = [];
    const add = (key, q, price) => lines.push({ key, q: q || 1, p: price != null ? price : SERVICES[key].price });
    const has = (re) => re.test(s);

    let freq = "once";
    if (has(/cada (dos|2) semanas|quincenal|semana por medio/)) freq = "biweekly";
    else if (has(/cada semana|semanal|todas las semanas|weekly/)) freq = "weekly";
    else if (has(/cada mes|mensual/)) freq = "monthly";

    const bedrooms = qty(s, "(?:cuartos?|recamaras?|habitaciones?|dormitorios?)");
    const big = has(/grande|enorme/);

    // Landscaping
    if (has(/limpieza de primavera|spring/)) add("spring");
    if (has(/cesped|pasto|zacate|grama|cortar|yarda(?! de mulch)/) && !has(/limpieza de primavera/)) add("mow", 1, big ? 75 : 55);
    if (has(/orilla|borde|filo|trimmer/)) add("edge");
    if (has(/mulch|mantillo|corteza/)) add("mulch", qty(s, "(?:yardas?|yd)") || 3);
    if (has(/hoja/)) add("leaves", 1, big ? 250 : 175);
    if (has(/arbust|seto|podar|poda/)) add("shrubs");
    if (has(/maleza|hierba mala|deshierb|yerba/)) add("weeds");
    if (has(/canaleta|gotera|desague/)) add("gutters");

    // Cleaning
    const cleaning = has(/limpi|casa|apartamento|departamento|oficina/) && !has(/hoja|canaleta|cesped|pasto/) || has(/limpieza (de casa|profunda|de mudanza|de oficina)/);
    if (cleaning) {
      let base = "house";
      if (has(/profund/)) base = "deep";
      if (has(/mudanza|move ?out/)) base = "moveout";
      if (has(/oficina/)) base = "office";
      let p = SERVICES[base].price;
      if (bedrooms && bedrooms > 2) p += (bedrooms - 2) * 25;
      add(base, 1, p);
    }
    const baths = qty(s, "banos?");
    if (baths && cleaning) add("baths", baths);
    const wins = qty(s, "ventanas?") || (has(/ventana/) ? 10 : null);
    if (wins) add("windows", wins);
    if (has(/horno/)) add("oven");
    if (has(/refri|refrigerador|nevera/)) add("fridge");

    const hours = qty(s, "(?:horas?|hrs?)");
    if (!lines.length) add("labor", hours || 3);

    return { lines, freq, hours: lines.some((l) => l.key === "labor") ? 0 : hours || 0, bedrooms };
  }

  function estimateScopeEN(est, c) {
    const f = FREQ[est.freq].en.toLowerCase();
    const parts = est.lines.map((l) => SERVICES[l.key].en.toLowerCase());
    const list = parts.length > 1 ? parts.slice(0, -1).join(", ") + " and " + parts[parts.length - 1] : parts[0];
    let txt = `Thank you for considering ${BIZ}. Based on your request, we propose ${f === "one-time service" ? "a one-time service" : f} at ${c.address}, including ${list}.`;
    if (est.hours) txt += ` We expect the crew to be on site for about ${est.hours} hours.`;
    txt += " All debris will be cleaned up and removed before we leave.";
    return txt;
  }

  /* ---------------- Translation for messages ---------------- */
  function phraseLookup(text, from) {
    const n = norm(text).replace(/[¡!¿?.,]/g, "").trim();
    for (const p of PHRASES) if (norm(p[from]).replace(/[¡!¿?.,]/g, "").trim() === n) return p[from === "es" ? "en" : "es"];
    for (const r of Object.values(CUSTOMER_REPLIES)) if (norm(r[from]).replace(/[¡!¿?.,]/g, "").trim() === n) return r[from === "es" ? "en" : "es"];
    return null;
  }
  async function translate(text, from, to) {
    const known = phraseLookup(text, from);
    if (known) return { text: known, ok: true };
    if (CFG.liveTranslation === false) return { text, ok: false };
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6000);
      const url = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(text) + "&langpair=" + from + "|" + to;
      const r = await fetch(url, { signal: ctrl.signal });
      clearTimeout(timer);
      const j = await r.json();
      const out = j && j.responseData && j.responseData.translatedText;
      if (j.responseStatus == 200 && out && !/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(out)) {
        const ta = document.createElement("textarea");
        ta.innerHTML = out; // decode HTML entities
        return { text: ta.value, ok: true };
      }
    } catch (e) {}
    return { text, ok: false };
  }

  /* ---------------- Actions ---------------- */
  function go(tab) { S.tab = tab; S.view = null; sheet = null; save(); render(true); }
  function openView(v) { S.view = v; save(); render(true); }
  function closeView() { S.view = null; save(); render(true); }
  function openSheet(s) { sheet = s; render(); }
  function closeSheet() { sheet = null; render(); }

  function pushMsg(cid, msg) {
    if (!S.threads[cid]) S.threads[cid] = [];
    const stored = Object.assign({ t: nowTime() }, msg);
    S.threads[cid].push(stored);
    save();
    return stored;
  }

  function scheduleCustomerReply(cid, kind) {
    const r = CUSTOMER_REPLIES[kind] || CUSTOMER_REPLIES.generic;
    setTimeout(() => {
      typingFor = cid; render();
      setTimeout(() => {
        typingFor = null;
        const viewing = S.view && S.view.type === "chat" && S.view.id === cid;
        pushMsg(cid, { from: "them", en: r.en, es: r.es, unread: !viewing });
        render();
        if (!viewing) toast("💬 " + cust(cid).name.split(" ")[0] + ": " + (S.lang === "es" ? r.es : r.en));
      }, 1800);
    }, 1200);
  }

  function replyKind(es) {
    const n = norm(es);
    if (/lluvia|jueves|cambio|otro dia/.test(n)) return "rain";
    if (/factura|pag/.test(n)) return "pay";
    if (/camino|llegamos/.test(n)) return "onway";
    if (/terminamos|listo/.test(n)) return "done";
    if (/estimado/.test(n)) return "estimate";
    return "generic";
  }

  async function sendOwnerMessage(cid, text) {
    text = text.trim();
    if (!text) return;
    S.drafts[cid] = "";
    const msg = pushMsg(cid, { from: "me", es: text, en: null, pending: true });
    render();
    const res = await translate(text, "es", "en");
    msg.en = res.text; msg.pending = false; msg.untranslated = !res.ok;
    save(); render();
    if (!res.ok) toast(t("translationOff"));
    scheduleCustomerReply(cid, replyKind(text));
  }

  async function sendCustomerMessage(cid, text) {
    text = text.trim();
    if (!text) return;
    S.drafts["cust-" + cid] = "";
    const msg = pushMsg(cid, { from: "them", en: text, es: null, pending: true });
    render();
    const res = await translate(text, "en", "es");
    msg.es = res.text; msg.pending = false; msg.untranslated = !res.ok;
    save(); render();
  }

  function createInvoice(cid, items, opts) {
    const id = "INV-" + S.nextInv++;
    const c = cust(cid);
    const inv = { id, cust: cid, items, date: todayShort(), status: "unpaid", autopay: !!c.autopay };
    if (c.autopay && opts && opts.allowAutopay) { inv.status = "paid"; inv.method = "card"; }
    S.invoices.unshift(inv);
    save();
    return inv;
  }

  function markPaid(invId, method, extra) {
    const inv = S.invoices.find((i) => i.id === invId);
    if (!inv) return;
    inv.status = "paid"; inv.method = method; inv.paidAt = todayShort();
    if (extra && extra.checkNo) inv.checkNo = extra.checkNo;
    const total = invTotal(inv);
    const mEn = { cash: "cash", check: "check", zelle: "Zelle", venmo: "Venmo", card: "card" }[method];
    const mEs = { cash: "efectivo", check: "cheque", zelle: "Zelle", venmo: "Venmo", card: "tarjeta" }[method];
    pushMsg(inv.cust, {
      from: "me", system: true,
      es: `Recibo: recibimos su pago de ${money2(total)} en ${mEs} (factura ${inv.id}). ¡Gracias!`,
      en: `Receipt: we received your ${mEn} payment of ${money2(total)} for invoice ${inv.id}. Thank you for your business!`,
    });
    save();
  }

  /* ---------------- Voice input ---------------- */
  function toggleMic() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (recognition) { recognition.stop(); return; }
    if (!SR) { fakeDictation(); toast(t("noMic")); return; }
    try {
      recognition = new SR();
      recognition.lang = "es-US";
      recognition.interimResults = true;
      recognition.continuous = true;
      const base = S.est.text ? S.est.text.trim() + " " : "";
      let finalText = "";
      recognition.onresult = (e) => {
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) finalText += e.results[i][0].transcript + " ";
          else interim += e.results[i][0].transcript;
        }
        S.est.text = (base + finalText + interim).replace(/\s+/g, " ");
        const ta = document.getElementById("est-text");
        if (ta) ta.value = S.est.text;
      };
      recognition.onerror = (e) => {
        if (e.error === "not-allowed" || e.error === "service-not-allowed") { toast(t("micDenied")); fakeDictation(); }
        else if (e.error !== "no-speech" && e.error !== "aborted") { toast(t("noMic")); fakeDictation(); }
      };
      recognition.onend = () => { recognition = null; save(); render(); };
      recognition.start();
      render();
    } catch (e) { recognition = null; fakeDictation(); }
  }

  function fakeDictation() {
    const sample = EXAMPLES[0];
    S.est.text = "";
    let i = 0;
    const tick = () => {
      i += 2;
      S.est.text = sample.slice(0, i);
      const ta = document.getElementById("est-text");
      if (ta) ta.value = S.est.text;
      if (i < sample.length) setTimeout(tick, 28); else save();
    };
    tick();
  }

  function runEstimate() {
    const text = (S.est.text || "").trim();
    if (!text) { toast(t("needDescription")); return; }
    const parsed = parseJob(text);
    S.est.lines = parsed.lines;
    S.est.freq = parsed.freq;
    S.est.hours = parsed.hours;
    S.est.id = "EST-" + S.nextEst++;
    S.est.sent = false;
    S.est.stage = "loading";
    S.est.step = 0;
    render(true);
    const steps = [600, 1300, 2100];
    steps.forEach((ms, i) => setTimeout(() => { S.est.step = i + 1; if (S.tab === "estimate") render(); }, ms));
    setTimeout(() => { S.est.stage = "result"; save(); if (S.tab === "estimate") render(true); }, 2700);
  }

  /* ---------------- Rendering ---------------- */
  function render(resetScroll) {
    const main = $app.querySelector(".main");
    const prevScroll = main && !resetScroll ? main.scrollTop : 0;
    const active = document.activeElement;
    const activeId = active && active.id;
    const selStart = active && active.selectionStart;

    let html = "";
    if (S.view && S.view.type === "chat") html = viewChat(S.view.id);
    else if (S.view && S.view.type === "invoice") html = viewInvoice(S.view.id);
    else {
      html = header() + `<div class="main">${({ home: viewHome, estimate: viewEstimate, messages: viewMessages, money: viewMoney }[S.tab] || viewHome)()}</div>` + tabbar();
    }
    if (sheet) html += `<div class="overlay" data-act="overlay"><div class="sheet ${sheet.cls || ""}" data-stop>${renderSheet()}</div></div>`;
    $app.innerHTML = html;

    const m2 = $app.querySelector(".main");
    if (m2) {
      if (S.view && S.view.type === "chat") m2.scrollTop = m2.scrollHeight;
      else m2.scrollTop = prevScroll;
    }
    if (activeId) {
      const el = document.getElementById(activeId);
      if (el && el.focus) { el.focus({ preventScroll: true }); try { if (selStart != null) el.setSelectionRange(selStart, selStart); } catch (e) {} }
    }
  }

  function header() {
    return `<header class="topbar">
      <div class="brand"><div class="brand-logo">🌿</div>${esc(BRAND)}</div>
      <div class="spacer"></div>
      <div class="lang-toggle">
        <button data-act="lang" data-v="es" class="${S.lang === "es" ? "on" : ""}">ES</button>
        <button data-act="lang" data-v="en" class="${S.lang === "en" ? "on" : ""}">EN</button>
      </div>
      <button class="icon-btn" data-act="settings" aria-label="${t("settings")}">⚙️</button>
    </header>`;
  }

  function tabbar() {
    const unread = Object.values(S.threads).reduce((n, th) => n + th.filter((m) => m.unread).length, 0);
    const tabs = [["home", "🏠", t("tabHome")], ["estimate", "🎙️", t("tabEstimate")], ["messages", "💬", t("tabMessages")], ["money", "💵", t("tabMoney")]];
    return `<nav class="tabbar">${tabs.map(([k, i, l]) => `<button data-act="tab" data-v="${k}" class="${S.tab === k ? "on" : ""}"><span class="ico">${i}</span>${l}${k === "messages" && unread ? `<span class="badge-dot">${unread}</span>` : ""}</button>`).join("")}</nav>`;
  }

  function statusPill(st) {
    const map = { scheduled: ["gray", "🕒"], onTheWay: ["blue", "🚚"], inProgress: ["amber", "🛠️"], done: ["green", "✓"] };
    const [c, i] = map[st] || map.scheduled;
    return `<span class="pill ${c}">${i} ${t(st)}</span>`;
  }

  function viewHome() {
    const h = new Date().getHours();
    const greet = h < 12 ? t("morning") : h < 19 ? t("afternoon") : t("evening");
    const owed = S.invoices.filter((i) => i.status !== "paid").reduce((s, i) => s + invTotal(i), 0);
    const week = S.invoices.filter((i) => i.status === "paid").slice(0, 5).reduce((s, i) => s + invTotal(i), 0);
    const jobs = S.jobs.map((j) => {
      const c = cust(j.cust);
      return `<button class="item" data-act="job" data-v="${j.id}">
        <div class="time"><b>${j.time}</b><span>${j.ampm}</span></div>
        <div class="grow">
          <div class="bold ellipsis">${esc(c.name)}</div>
          <div class="small muted ellipsis">${j.svc.map((k) => svcName(k)).join(" + ")}</div>
          <div class="row" style="gap:6px;margin-top:5px">${statusPill(j.status)}<span class="tiny muted">👷 ${esc(j.crew)}</span></div>
        </div>
        <div class="right"><div class="bold">${money(j.price)}</div><div class="chev">›</div></div>
      </button>`;
    }).join("");
    return `
      <div class="muted small">${todayLong(S.lang)}</div>
      <h1>${greet}, ${esc(OWNER)} 👋</h1>
      <div class="stats">
        <div class="stat"><div class="v">${S.jobs.length}</div><div class="l">${t("jobsToday")}</div></div>
        <div class="stat amber"><div class="v">${money(owed)}</div><div class="l">${t("toCollect")}</div></div>
        <div class="stat green"><div class="v">${money(week)}</div><div class="l">${t("collectedWeek")}</div></div>
      </div>
      <div class="quick">
        <button class="primary" data-act="tab" data-v="estimate"><span class="qi">🎙️</span><span>${t("newEstimate")}<div class="tiny" style="opacity:.85;font-weight:500">${t("newEstimateSub")}</div></span></button>
        <button data-act="collect"><span class="qi">💵</span>${t("collect")}</button>
      </div>
      <h2>${t("schedule")}</h2>
      ${jobs}
      <div class="demo-note">${t("demoNote")}</div>`;
  }

  function viewEstimate() {
    const e = S.est;
    const custOpts = S.customers.map((c) => `<option value="${c.id}" ${e.cust === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("");
    if (e.stage === "loading") {
      const st = e.step || 0;
      return `<div class="ai-loading card"><div class="spinner"></div><div class="bold">${t("aiWorking")}</div>
        <div class="ai-steps"><div class="${st >= 1 ? "done" : ""}">✓ ${t("aiStep1")}</div><div class="${st >= 2 ? "done" : ""}">✓ ${t("aiStep2")}</div><div class="${st >= 3 ? "done" : ""}">✓ ${t("aiStep3")}</div></div></div>`;
    }
    if (e.stage === "result") return viewEstimateResult();
    return `
      <div class="row between"><h1>${t("estimateTitle")}</h1><span class="ai-tag">✨ IA</span></div>
      <p class="muted small" style="margin-top:4px">${t("estimateIntro")}</p>
      <div class="field"><label>${t("customer")}</label><select class="select" id="est-cust" data-change="estcust">${custOpts}</select></div>
      <div class="mic-wrap" style="margin-top:18px">
        <button class="mic ${recognition ? "listening" : ""}" data-act="mic" aria-label="${t("tapToTalk")}">${recognition ? "■" : "🎙️"}</button>
        <div class="small bold" style="margin-top:10px">${recognition ? t("listening") : t("tapToTalk")}</div>
      </div>
      <div class="or">${t("orType")}</div>
      <div class="field"><textarea class="textarea" id="est-text" data-input="esttext" placeholder="${esc(t("placeholder"))}">${esc(e.text)}</textarea></div>
      <div class="field"><label>${t("examples")}</label>
        <div class="chips">${EXAMPLES.map((x, i) => `<button class="chip" data-act="example" data-v="${i}">${esc(x.split(",")[0].slice(0, 34))}…</button>`).join("")}</div>
      </div>
      <div style="margin-top:18px"><button class="btn" data-act="generate">✨ ${t("generate")}</button></div>`;
  }

  function viewEstimateResult() {
    const e = S.est, c = cust(e.cust);
    const total = e.lines.reduce((s, l) => s + l.q * l.p, 0);
    const lines = e.lines.map((l, i) => {
      const sv = SERVICES[l.key];
      const unit = sv.unitEs ? ` <span class="muted small">× ${l.q} ${S.lang === "es" ? sv.unitEs : sv.unitEn}${l.q > 1 ? "s" : ""}</span>` : "";
      return `<div class="line"><div class="grow"><div class="bold">${svcName(l.key)}${unit}</div>${sv.unitEs ? `<div class="tiny muted">${money(l.p)} / ${S.lang === "es" ? sv.unitEs : sv.unitEn}</div>` : ""}</div>
        <input class="price-in" inputmode="decimal" id="price-${i}" data-change="price" data-v="${i}" value="${l.q * l.p}" ${e.sent ? "disabled" : ""}/>
        ${e.sent ? "" : `<button class="del" data-act="delline" data-v="${i}" aria-label="x">✕</button>`}</div>`;
    }).join("");
    const docRows = e.lines.map((l) => {
      const sv = SERVICES[l.key];
      const label = sv.en + (sv.unitEn ? ` (${l.q} ${sv.unitEn}${l.q > 1 && !sv.unitEn.includes(".") ? "s" : ""} @ ${money(l.p)})` : "");
      return `<tr><td>${esc(label)}</td><td class="amt">${money2(l.q * l.p)}</td></tr>`;
    }).join("");
    const perVisit = e.freq !== "once" ? `<p class="fine">Price shown is per visit. ${FREQ[e.freq].en} continues until you ask us to pause or stop.</p>` : "";
    return `
      <div class="row between"><h1 style="font-size:21px">${t("estimateFor")} ${esc(c.name.split(" ")[0])}</h1><span class="ai-tag">✨ IA</span></div>
      <div class="card" style="margin-top:12px">
        <div class="row between"><div class="bold">${t("whatAiUnderstood")}</div><span class="pill green">${FREQ[e.freq][S.lang] || FREQ[e.freq].es}</span></div>
        <div class="tiny muted" style="margin:2px 0 4px">“${esc(e.text)}”</div>
        ${lines}
        <div class="row between" style="padding-top:10px"><span class="bold">${t("total")}</span><span class="bold" style="font-size:20px">${money2(total)}</span></div>
        ${e.sent ? "" : `<div class="tiny muted">${t("tapPrice")}</div>`}
      </div>
      <h2>${t("customerSees")}</h2>
      <div class="doc">
        <div class="doc-head"><div><div class="biz">${esc(BIZ)}</div><div class="fine">${esc(BIZ_PHONE)}</div></div><div class="right"><div class="kind">Estimate</div><div class="fine">#${e.id}<br>${todayShort()}</div></div></div>
        <p><b>Prepared for:</b> ${esc(c.name)}<br><span class="fine">${esc(c.address)}</span></p>
        <p>${esc(estimateScopeEN(e, c))}</p>
        <table>${docRows}<tr class="total"><td>Total${e.freq !== "once" ? " per visit" : ""}</td><td class="amt">${money2(total)}</td></tr></table>
        ${perVisit}
        <p class="fine">This estimate is valid for 30 days. Payment is due upon completion. We accept card, bank transfer, cash, check, Zelle and Venmo.</p>
        <div style="margin-top:12px;font-family:-apple-system,sans-serif"><span style="display:inline-block;background:var(--brand);color:#fff;border-radius:10px;padding:9px 16px;font-weight:700;font-size:14px">Approve estimate</span></div>
      </div>
      <div style="margin-top:16px">
        ${e.sent
          ? `<button class="btn" data-act="est-invoice">🧾 ${t("makeInvoice")}</button><button class="btn secondary" data-act="openchat" data-v="${e.cust}">💬 ${t("viewChat")}</button>`
          : `<button class="btn" data-act="est-send">📲 ${t("sendEstimate")}</button>`}
        <button class="btn secondary" data-act="est-reset">↺ ${t("startOver")}</button>
      </div>`;
  }

  function viewMessages() {
    const ids = S.customers.map((c) => c.id).filter((id) => S.threads[id] && S.threads[id].length);
    ids.sort((a, b) => (S.threads[b].some((m) => m.unread) ? 1 : 0) - (S.threads[a].some((m) => m.unread) ? 1 : 0));
    const rest = S.customers.filter((c) => !ids.includes(c.id));
    const rows = ids.map((id) => {
      const c = cust(id), th = S.threads[id], last = th[th.length - 1];
      const unread = th.filter((m) => m.unread).length;
      const preview = S.lang === "es" ? last.es || last.en : last.from === "me" ? last.es : last.es || last.en;
      return `<button class="item" data-act="openchat" data-v="${id}">
        <div class="avatar" style="background:${c.color}">${initials(c.name)}</div>
        <div class="grow"><div class="row between"><span class="bold ellipsis">${esc(c.name)}</span><span class="tiny muted">${esc(last.t)}</span></div>
          <div class="small ${unread ? "bold" : "muted"} ellipsis">${last.from === "me" ? "✓ " : ""}${esc(preview || "")}</div></div>
        ${unread ? `<span class="badge-dot" style="position:static">${unread}</span>` : ""}
      </button>`;
    }).join("");
    const others = rest.map((c) => `<button class="item" data-act="openchat" data-v="${c.id}"><div class="avatar" style="background:${c.color}">${initials(c.name)}</div><div class="grow"><div class="bold">${esc(c.name)}</div><div class="small muted">${t("noMessages")}</div></div><div class="chev">›</div></button>`).join("");
    return `<h1>${t("messages")}</h1>
      <div class="en-banner" style="margin-top:10px">🌎 ${t("chatHint")}</div>
      ${rows}${others ? `<div style="margin-top:8px">${others}</div>` : ""}`;
  }

  function viewChat(cid) {
    const c = cust(cid);
    const th = S.threads[cid] || [];
    th.forEach((m) => (m.unread = false));
    save();
    const cm = S.chatMode === "customer";
    const bubbles = th.map((m) => {
      // In customer mode, the customer is "me" on their phone.
      const side = cm ? (m.from === "me" ? "them" : "me") : m.from;
      let main, sub = "";
      if (!cm) {
        if (m.from === "me") { main = m.es; sub = m.pending ? `<span class="tr">${t("translating")}</span>` : `<span class="tr"><b>${t("theyRead")}:</b> ${esc(m.en)}</span>`; }
        else { main = m.pending ? m.en : m.es || m.en; sub = m.pending ? `<span class="tr">${t("translating")}</span>` : `<span class="tr"><b>${t("original")}:</b> ${esc(m.en)}</span>`; }
      } else {
        main = m.en || m.es;
      }
      return `<div class="bubble-wrap ${side}"><div class="bubble">${esc(main)}${sub}</div><div class="meta">${esc(m.t)}${m.untranslated && !cm ? " · ⚠️" : ""}</div></div>`;
    }).join("");
    const typing = typingFor === cid ? `<div class="bubble-wrap ${cm ? "me" : "them"}"><div class="bubble typing"><span></span><span></span><span></span></div></div>` : "";
    const quick = cm ? "" : `<div class="quick-replies">${[["quick1", 0], ["quick2", 1], ["quick3", 2], ["quick4", 3]].map(([k, i]) => `<button data-act="quick" data-v="${i}">${t(k)}</button>`).join("")}</div>`;
    const draftKey = cm ? "cust-" + cid : cid;
    return `
      <header class="topbar sub">
        <button class="icon-btn" data-act="back" aria-label="${t("back")}">‹</button>
        <div class="avatar" style="background:${c.color};width:36px;height:36px;font-size:13px">${initials(c.name)}</div>
        <div class="title ellipsis">${esc(c.name)}<small>${esc(c.phone)} · ${cm ? "English" : "Español ⇄ English"}</small></div>
      </header>
      <div class="view-switch"><button data-act="chatmode" data-v="owner" class="${!cm ? "on" : ""}">🇲🇽 ${t("ownerView")}</button><button data-act="chatmode" data-v="customer" class="${cm ? "on" : ""}">🇺🇸 ${t("customerView")}</button></div>
      <div class="main flush ${cm ? "customer-mode" : ""}"><div class="chat">${bubbles}${typing}</div></div>
      <div class="composer">
        ${quick}
        <div class="hint">${cm ? t("chatHintCustomer") : t("chatHint")}</div>
        <div class="row">
          <input class="input" id="chat-input" data-input="draft" data-v="${draftKey}" placeholder="${esc(cm ? t("writeCustomer") : t("write"))}" value="${esc(S.drafts[draftKey] || "")}" enterkeyhint="send" autocomplete="off" />
          <button class="send" data-act="send" data-v="${cid}" aria-label="send">➤</button>
        </div>
      </div>`;
  }

  function viewMoney() {
    const owed = S.invoices.filter((i) => i.status !== "paid");
    const paid = S.invoices.filter((i) => i.status === "paid");
    const owedSum = owed.reduce((s, i) => s + invTotal(i), 0);
    const paidSum = paid.reduce((s, i) => s + invTotal(i), 0);
    const nonCard = paid.filter((i) => i.method !== "card").reduce((s, i) => s + invTotal(i), 0);
    const f = S.invoiceFilter;
    const list = S.invoices.filter((i) => f === "all" || (f === "unpaid" ? i.status !== "paid" : i.status === "paid"));
    const rows = list.map((inv) => {
      const c = cust(inv.cust);
      const pill = inv.status === "paid" ? `<span class="pill green">✓ ${t("paidLabel")} · ${t(inv.method)}</span>` : inv.status === "overdue" ? `<span class="pill red">${t("overdue")}</span>` : `<span class="pill amber">${t("pending")}</span>`;
      return `<button class="item" data-act="invoice" data-v="${inv.id}">
        <div class="avatar" style="background:${c.color}">${initials(c.name)}</div>
        <div class="grow"><div class="bold ellipsis">${esc(c.name)}</div><div class="tiny muted">${inv.id} · ${inv.date}${inv.autopay ? " · 🔁 " + t("autopay") : ""}</div><div style="margin-top:4px">${pill}</div></div>
        <div class="right bold">${money(invTotal(inv))}</div>
      </button>`;
    }).join("");
    return `<h1>${t("money")}</h1>
      <div class="stats">
        <div class="stat amber"><div class="v">${money(owedSum)}</div><div class="l">${t("toCollect")}</div></div>
        <div class="stat green"><div class="v">${money(paidSum)}</div><div class="l">${t("collectedMonth")}</div></div>
        <div class="stat"><div class="v">${paidSum ? Math.round((nonCard / paidSum) * 100) : 0}%</div><div class="l">${S.lang === "es" ? "Efectivo/Zelle/cheque" : "Cash/Zelle/check"}</div></div>
      </div>
      <div class="chips" style="margin:16px 0 10px">${["all", "unpaid", "paid"].map((k) => `<button class="chip ${f === k ? "on" : ""}" data-act="filter" data-v="${k}">${t(k)}</button>`).join("")}</div>
      ${rows || `<div class="empty">—</div>`}`;
  }

  function invoiceDoc(inv, receipt) {
    const c = cust(inv.cust);
    const total = invTotal(inv);
    const rows = inv.items.map(([k, q, p]) => {
      const sv = SERVICES[k];
      const label = sv.en + (sv.unitEn && q > 1 ? ` (${q} ${sv.unitEn}${sv.unitEn.includes(".") ? "" : "s"} @ ${money(p)})` : "");
      return `<tr><td>${esc(label)}</td><td class="amt">${money2(q * p)}</td></tr>`;
    }).join("");
    const mEn = { cash: "Cash", check: "Check", zelle: "Zelle", venmo: "Venmo", card: "Card (Visa •••• 4242)" }[inv.method] || "";
    return `<div class="doc">
      ${inv.status === "paid" ? `<div class="stamp">PAID</div>` : ""}
      <div class="doc-head"><div><div class="biz">${esc(BIZ)}</div><div class="fine">${esc(BIZ_PHONE)}</div></div><div class="right"><div class="kind">${receipt ? "Receipt" : "Invoice"}</div><div class="fine">#${inv.id}<br>${inv.date}</div></div></div>
      <p><b>Bill to:</b> ${esc(c.name)}<br><span class="fine">${esc(c.address)}</span></p>
      <table>${rows}<tr class="total"><td>${receipt ? "Amount paid" : "Total due"}</td><td class="amt">${money2(total)}</td></tr></table>
      ${inv.status === "paid" ? `<p class="fine">Paid ${inv.paidAt || inv.date} · ${esc(mEn)}${inv.checkNo ? " #" + esc(inv.checkNo) : ""}</p><p>Thank you for your business!</p>` : `<p class="fine">Due upon receipt. Pay securely by card or bank transfer with the button below. We also accept cash, check, Zelle and Venmo.</p>
      <div style="margin-top:10px;font-family:-apple-system,sans-serif"><span style="display:inline-block;background:#635bff;color:#fff;border-radius:10px;padding:9px 16px;font-weight:700;font-size:14px">Pay ${money2(total)}</span></div>`}
    </div>`;
  }

  function viewInvoice(id) {
    const inv = S.invoices.find((i) => i.id === id);
    if (!inv) { S.view = null; return ""; }
    const c = cust(inv.cust);
    const actions = inv.status === "paid"
      ? `<div class="card"><div class="kv"><span>${t("paidWith")}</span><b>${t(inv.method)}${inv.checkNo ? " #" + esc(inv.checkNo) : ""}</b></div>${inv.autopay ? `<div class="tiny muted">🔁 ${t("autopayOn")}</div>` : ""}</div>
         <div style="margin-top:12px"><button class="btn secondary" data-act="receipt" data-v="${inv.id}">🧾 ${t("viewReceipt")}</button></div>`
      : `<button class="btn blue" data-act="paycard" data-v="${inv.id}">💳 ${t("customerPaysCard")}</button>
         <button class="btn" data-act="markpaid" data-v="${inv.id}">💵 ${t("markPaid")}</button>
         <button class="btn secondary" data-act="paylink" data-v="${inv.id}">📲 ${t("sendPayLink")}</button>`;
    return `
      <header class="topbar sub"><button class="icon-btn" data-act="back">‹</button><div class="title">${t("invoice")} ${inv.id}<small>${esc(c.name)}</small></div></header>
      <div class="main">
        <div class="en-banner">🇺🇸 ${t("customerSees")}</div>
        ${invoiceDoc(inv)}
        <div style="margin-top:16px">${actions}</div>
      </div>`;
  }

  /* ---------------- Bottom sheets ---------------- */
  function renderSheet() {
    const s = sheet;
    const grab = `<div class="grab"></div>`;
    if (s.type === "job") {
      const j = S.jobs.find((x) => x.id === s.id), c = cust(j.cust);
      let btns = "";
      if (j.status === "scheduled") btns = `<button class="btn soft" data-act="onway" data-v="${j.id}">🚚 ${t("notifyOnWay")}</button><button class="btn secondary" data-act="jobstart" data-v="${j.id}">🛠️ ${t("startJob")}</button>`;
      else if (j.status === "onTheWay") btns = `<button class="btn" data-act="jobstart" data-v="${j.id}">🛠️ ${t("startJob")}</button>`;
      else if (j.status === "inProgress") btns = `<button class="btn" data-act="jobdone" data-v="${j.id}">✓ ${t("markDone")}</button>`;
      else btns = j.invoice ? `<button class="btn" data-act="invoice" data-v="${j.invoice}">🧾 ${t("openInvoice")}</button>` : `<button class="btn" data-act="jobinvoice" data-v="${j.id}">🧾 ${t("createInvoice")}</button>`;
      return `${grab}<div class="row"><div class="avatar" style="background:${c.color}">${initials(c.name)}</div><div class="grow"><h3>${esc(c.name)}</h3><div class="small muted">${j.time} ${j.ampm} · 👷 ${esc(j.crew)}</div></div>${statusPill(j.status)}</div>
        <div class="card" style="margin-top:14px">
          <div class="kv"><span>${t("address")}</span><b class="right">${esc(c.address)}</b></div>
          <div class="kv"><span>${t("service")}</span><b class="right">${j.svc.map((k) => svcName(k)).join(" + ")}</b></div>
          <div class="kv"><span>${t("frequency")}</span><b>${FREQ[j.freq][S.lang] || FREQ[j.freq].es}</b></div>
          <div class="kv"><span>${t("price")}</span><b>${money2(j.price)}</b></div>
          ${c.autopay ? `<div class="tiny muted" style="margin-top:6px">🔁 ${t("autopayOn")}</div>` : ""}
        </div>
        <div style="margin-top:14px">${btns}<button class="btn secondary" data-act="openchat" data-v="${c.id}">💬 ${t("messages")}</button></div>`;
    }
    if (s.type === "markpaid") {
      const inv = S.invoices.find((i) => i.id === s.id);
      const methods = [["cash", "💵"], ["check", "📝"], ["zelle", "⚡"], ["venmo", "📱"]];
      return `${grab}<h3>${t("howPaid")}</h3><div class="small muted">${t("howPaidSub")}</div>
        <div class="methods">${methods.map(([k, i]) => `<button class="method ${s.method === k ? "on" : ""}" data-act="pickmethod" data-v="${k}"><span class="mi">${i}</span>${t(k)}</button>`).join("")}</div>
        ${s.method === "check" ? `<div class="field"><label>${t("checkNumber")}</label><input class="input" id="check-no" inputmode="numeric" data-input="checkno" value="${esc(s.checkNo || "")}"/></div>` : ""}
        <div style="margin-top:16px"><button class="btn" data-act="confirmpaid" ${s.method ? "" : "disabled"}>✓ ${t("confirmPaid")} ${money2(invTotal(inv))}</button></div>`;
    }
    if (s.type === "receipt") {
      const inv = S.invoices.find((i) => i.id === s.id);
      return `${grab}${s.fresh ? `<div class="success"><div class="big">✓</div><h3>${t("receiptSent")}</h3><div class="small muted">${esc(cust(inv.cust).name)} · ${esc(cust(inv.cust).phone)}</div></div>` : ""}
        <div class="en-banner" style="margin-top:12px">🇺🇸 ${t("customerSees")}</div>${invoiceDoc(inv, true)}
        <div style="margin-top:14px"><button class="btn secondary" data-act="closesheet">${t("close")}</button></div>`;
    }
    if (s.type === "checkout") return checkoutSheet(s);
    if (s.type === "collect") {
      const owed = S.invoices.filter((i) => i.status !== "paid");
      return `${grab}<h3>${t("collectSheet")}</h3>
        <div style="margin-top:12px">${owed.length ? owed.map((inv) => {
          const c = cust(inv.cust);
          return `<button class="item" data-act="invoice" data-v="${inv.id}"><div class="avatar" style="background:${c.color}">${initials(c.name)}</div><div class="grow"><div class="bold">${esc(c.name)}</div><div class="tiny muted">${inv.id} · ${inv.date}</div></div><div class="bold">${money(invTotal(inv))}</div></button>`;
        }).join("") : `<div class="empty">🎉 ${t("nothingToCollect")}</div>`}</div>`;
    }
    if (s.type === "settings") {
      return `${grab}<h3>${t("settings")}</h3>
        <div class="card" style="margin-top:12px">
          <div class="kv"><span>${S.lang === "es" ? "Negocio" : "Business"}</span><b>${esc(BIZ)}</b></div>
          <div class="kv"><span>${t("language")}</span><div class="lang-toggle" style="background:var(--brand)"><button data-act="lang" data-v="es" class="${S.lang === "es" ? "on" : ""}">Español</button><button data-act="lang" data-v="en" class="${S.lang === "en" ? "on" : ""}">English</button></div></div>
        </div>
        <p class="small muted">${t("aboutDemo")}</p>
        <button class="btn secondary" data-act="reset">↺ ${t("resetDemo")}</button>
        <div class="demo-note">${esc(BRAND)} · demo v1</div>`;
    }
    return "";
  }

  function checkoutSheet(s) {
    const inv = S.invoices.find((i) => i.id === s.id);
    const total = invTotal(inv);
    const c = cust(inv.cust);
    if (s.stage === "done") {
      const fee = Math.round(total * 0.034 * 100) / 100;
      return `<div class="grab"></div><div class="success"><div class="big">✓</div><h3>${S.lang === "es" ? "¡Pago recibido!" : "Payment received!"}</h3>
        <div class="small muted">${esc(c.name)} · ${money2(total)} · Visa •••• 4242</div></div>
        <div class="card" style="margin-top:12px">
          <div class="kv"><span>${t("total")}</span><b>${money2(total)}</b></div>
          <div class="kv"><span>${t("fee")} (tarjeta)</span><span>−${money2(fee)}</span></div>
          <div class="kv"><span class="bold" style="color:var(--text)">${t("youGet")}</span><b style="color:var(--brand)">${money2(total - fee)}</b></div>
          <div class="tiny muted">🏦 ${t("deposit")}</div>
          ${s.save ? `<div class="tiny muted" style="margin-top:6px">🔁 ${t("autopayOn")}</div>` : ""}
        </div>
        <div style="margin-top:14px"><button class="btn" data-act="closesheet">${t("close")}</button></div>`;
    }
    const processing = s.stage === "processing";
    return `<div class="grab"></div>
      <div class="co-head"><div class="tiny muted" style="font-weight:700;letter-spacing:1px">CUSTOMER'S PHONE · ENGLISH</div>
        <div class="small" style="margin-top:6px">Pay ${esc(BIZ)}</div><div class="co-amt">${money2(total)}</div><div class="tiny muted">Invoice ${inv.id}</div></div>
      <button class="btn dark"> Pay</button>
      <div class="or" style="margin:12px 0">or pay with card</div>
      <div class="card-box">
        <input class="input" value="4242 4242 4242 4242" readonly />
        <div class="split"><input class="input" value="12 / 28" readonly /><input class="input" value="123" readonly /></div>
      </div>
      <label class="check"><input type="checkbox" id="save-card" ${s.save ? "checked" : ""} data-change="savecard"/><span>Save my card and pay automatically after each visit</span></label>
      <div style="margin-top:14px"><button class="btn blue" data-act="dopay" ${processing ? "disabled" : ""}>${processing ? "Processing…" : "Pay " + money2(total)}</button></div>
      <div class="secure">🔒 Secure payment · demo, no real charge</div>`;
  }

  /* ---------------- Event handling ---------------- */
  $app.addEventListener("click", (ev) => {
    const el = ev.target.closest("[data-act]");
    if (!el) return;
    if (el.dataset.act === "overlay" && ev.target.closest("[data-stop]")) return;
    const a = el.dataset.act, v = el.dataset.v;

    switch (a) {
      case "overlay": case "closesheet": closeSheet(); break;
      case "tab": go(v); break;
      case "lang": S.lang = v; document.documentElement.lang = v; save(); render(); break;
      case "settings": openSheet({ type: "settings" }); break;
      case "reset":
        localStorage.removeItem(STORE_KEY); S = seed(); sheet = null; render(true); toast(t("resetDone")); break;
      case "back": closeView(); break;
      case "job": openSheet({ type: "job", id: v }); break;
      case "collect": openSheet({ type: "collect" }); break;

      case "onway": {
        const j = S.jobs.find((x) => x.id === v);
        j.status = "onTheWay";
        pushMsg(j.cust, { from: "me", es: PHRASES[0].es, en: PHRASES[0].en });
        save(); render();
        toast(t("onWaySent") + " " + cust(j.cust).name.split(" ")[0]);
        scheduleCustomerReply(j.cust, "onway");
        break;
      }
      case "jobstart": { const j = S.jobs.find((x) => x.id === v); j.status = "inProgress"; save(); render(); break; }
      case "jobdone": {
        const j = S.jobs.find((x) => x.id === v);
        j.status = "done";
        pushMsg(j.cust, { from: "me", es: PHRASES[1].es, en: PHRASES[1].en });
        save(); render(); toast("✓ " + t("jobDone")); break;
      }
      case "jobinvoice": {
        const j = S.jobs.find((x) => x.id === v);
        const items = j.svc.map((k, i) => [k, 1, i === 0 ? j.price - j.svc.slice(1).reduce((s, kk) => s + SERVICES[kk].price, 0) : SERVICES[k].price]);
        const inv = createInvoice(j.cust, items);
        j.invoice = inv.id; save();
        sheet = null; openView({ type: "invoice", id: inv.id });
        toast("🧾 " + t("invoiceCreated"));
        break;
      }

      case "mic": toggleMic(); break;
      case "example": S.est.text = EXAMPLES[+v]; save(); render(); break;
      case "generate": if (recognition) recognition.stop(); runEstimate(); break;
      case "delline": S.est.lines.splice(+v, 1); save(); render(); break;
      case "est-reset": S.est = Object.assign(seed().est, { cust: S.est.cust }); save(); render(true); break;
      case "est-send": {
        const e = S.est, c = cust(e.cust);
        const total = e.lines.reduce((s, l) => s + l.q * l.p, 0);
        e.sent = true;
        pushMsg(e.cust, {
          from: "me",
          es: `Le mandé el estimado ${e.id} por ${money2(total)}. ¿Tiene alguna pregunta?`,
          en: `Hi ${c.name.split(" ")[0]}, here is your estimate ${e.id} for ${money2(total)}. You can review and approve it here: ${BRAND.toLowerCase()}.app/e/${e.id.toLowerCase()}`,
        });
        save(); render();
        toast("📲 " + t("estimateSent") + " " + c.name.split(" ")[0]);
        scheduleCustomerReply(e.cust, "estimate");
        break;
      }
      case "est-invoice": {
        const e = S.est;
        const inv = createInvoice(e.cust, e.lines.map((l) => [l.key, l.q, l.p]));
        S.est = Object.assign(seed().est, { cust: e.cust });
        S.tab = "money";
        openView({ type: "invoice", id: inv.id });
        toast("🧾 " + t("invoiceCreated"));
        break;
      }

      case "openchat": sheet = null; S.chatMode = "owner"; openView({ type: "chat", id: v }); break;
      case "chatmode": S.chatMode = v; save(); render(); break;
      case "quick": {
        const cid = S.view.id;
        const p = PHRASES[+v];
        pushMsg(cid, { from: "me", es: p.es, en: p.en });
        render();
        scheduleCustomerReply(cid, ["onway", "done", "pay", "rain"][+v]);
        break;
      }
      case "send": {
        const input = document.getElementById("chat-input");
        const text = input ? input.value : "";
        if (S.chatMode === "customer") sendCustomerMessage(v, text); else sendOwnerMessage(v, text);
        break;
      }

      case "filter": S.invoiceFilter = v; save(); render(); break;
      case "invoice": sheet = null; openView({ type: "invoice", id: v }); break;
      case "markpaid": openSheet({ type: "markpaid", id: v, method: null }); break;
      case "pickmethod": sheet.method = v; render(); break;
      case "confirmpaid": {
        markPaid(sheet.id, sheet.method, { checkNo: sheet.checkNo });
        sheet = { type: "receipt", id: sheet.id, fresh: true };
        render();
        break;
      }
      case "receipt": openSheet({ type: "receipt", id: v }); break;
      case "paylink": {
        const inv = S.invoices.find((i) => i.id === v), c = cust(inv.cust);
        pushMsg(inv.cust, {
          from: "me",
          es: `Su factura ${inv.id} por ${money2(invTotal(inv))} está lista. Puede pagar con tarjeta en el enlace.`,
          en: `Hi ${c.name.split(" ")[0]}, your invoice ${inv.id} for ${money2(invTotal(inv))} is ready. Pay securely here: ${BRAND.toLowerCase()}.app/p/${inv.id.toLowerCase()}`,
        });
        toast("📲 " + t("payLinkSent") + " " + c.name.split(" ")[0]);
        scheduleCustomerReply(inv.cust, "pay");
        break;
      }
      case "paycard": openSheet({ type: "checkout", id: v, stage: "form", save: true, cls: "checkout" }); break;
      case "dopay": {
        sheet.stage = "processing"; render();
        setTimeout(() => {
          const inv = S.invoices.find((i) => i.id === sheet.id);
          if (sheet.save) { cust(inv.cust).autopay = true; inv.autopay = true; }
          markPaid(inv.id, "card");
          sheet.stage = "done"; render();
        }, 1500);
        break;
      }
    }
  });

  $app.addEventListener("input", (ev) => {
    const el = ev.target;
    const k = el.dataset.input;
    if (k === "esttext") { S.est.text = el.value; save(); }
    else if (k === "draft") { S.drafts[el.dataset.v] = el.value; }
    else if (k === "checkno" && sheet) { sheet.checkNo = el.value; }
  });

  $app.addEventListener("change", (ev) => {
    const el = ev.target;
    const k = el.dataset.change;
    if (k === "estcust") { S.est.cust = el.value; save(); }
    else if (k === "price") {
      const i = +el.dataset.v, line = S.est.lines[i];
      const val = parseFloat(String(el.value).replace(/[^0-9.]/g, ""));
      if (line && !isNaN(val)) { line.p = Math.round((val / line.q) * 100) / 100; }
      save(); render();
    } else if (k === "savecard" && sheet) { sheet.save = el.checked; }
  });

  $app.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" && ev.target.id === "chat-input") {
      ev.preventDefault();
      const btn = $app.querySelector('[data-act="send"]');
      if (btn) btn.click();
    }
  });

  // Coming back to the app mid-estimate should not leave a spinner forever.
  if (S.est.stage === "loading") S.est.stage = "result";
  document.documentElement.lang = S.lang;
  render(true);
})();

/* Clickable demo: Spanish-first business app for landscaping & cleaning crews.
   Everything is fake data stored in the browser. No real money moves. */
(function () {
  "use strict";

  const CFG = window.APP_CONFIG || {};
  const BRAND = CFG.brandName || "Cuadrix";
  // Painting version: open the demo with ?oficio=pintura (or set demoTrade: "pintura" in config.js).
  const QS = new URLSearchParams(location.search);
  const PAINT = /^(pintura|pintor|painting|painter)$/i.test(QS.get("oficio") || QS.get("trade") || CFG.demoTrade || "");
  const PAINT_BIZ = CFG.paintingBusiness || {};
  // Personalize a link for one owner: ?oficio=pintura&negocio=Luis%20Family%20Construction&dueno=Luis
  const clean = (v) => (v || "").replace(/[<>]/g, "").trim().slice(0, 60);
  const QBIZ = clean(QS.get("negocio")), QOWNER = clean(QS.get("dueno"));
  const BIZ = QBIZ ? QBIZ : PAINT ? PAINT_BIZ.name || "Rivera Painting & Remodeling" : (CFG.demoBusiness && CFG.demoBusiness.name) || "López Landscaping & Cleaning";
  const OWNER = QOWNER ? QOWNER : PAINT ? PAINT_BIZ.owner || "Miguel" : (CFG.demoBusiness && CFG.demoBusiness.owner) || "Carlos";
  const BIZ_PHONE = (PAINT ? PAINT_BIZ.phone : CFG.demoBusiness && CFG.demoBusiness.phone) || "(914) 555-0187";
  const STORE_KEY = (PAINT ? "crew-demo-paint-v1" : "crew-demo-v3") + (QBIZ ? "-" + QBIZ.toLowerCase().replace(/[^a-z0-9]+/g, "-") : "");
  const DAY = 864e5;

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
      estimateTitle: "Estimado por voz", estimateIntro: "Describe el trabajo en español, como se lo dirías a un compañero. Cuadrix escribe un estimado profesional en inglés para tu cliente.",
      tapToTalk: "Toca para hablar", listening: "Escuchando… toca para parar", orType: "o escribe aquí",
      placeholder: PAINT ? "Ej: Pintar 2 cuartos de 12 por 14 con el techo, 2 puertas y 3 ventanas" : "Ej: Cortar el césped y las orillas, poner 4 yardas de mulch en el frente, cada semana",
      examples: "Ejemplos", customer: "Cliente", generate: "Crear estimado", aiWorking: "Cuadrix está preparando tu estimado",
      aiStep1: "Entendiendo el trabajo…", aiStep2: "Calculando precios…", aiStep3: "Escribiendo en inglés profesional…",
      whatAiUnderstood: "Lo que entendió Cuadrix", tapPrice: "Toca un precio para cambiarlo",
      customerSees: "Tu cliente lo recibe así, en inglés", sendEstimate: "Enviar estimado",
      makeInvoice: "Convertir en factura", startOver: "Empezar otro", total: "Total", addLine: "Agregar",
      estimateSent: "Estimado enviado a", needDescription: "Primero describe el trabajo",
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
      customers: "Clientes", customersSub: "Toca para escribirle", modeVoice: "Con voz", modeCalc: "Calculadora",
      pickTrade: "Elige el oficio", trades30: "30 oficios. Pon las medidas y la app calcula materiales y precio.",
      changeTrade: "Cambiar oficio", calcEmpty: "Pon las medidas para ver el cálculo.", useInEstimate: "Usar en el estimado",
      customJob: "Este oficio usa líneas a tu gusto. En la demo, prueba otro oficio o usa la voz.",
      sendVia: "¿Cómo lo mandas?", sendViaSub: "Sale desde tu número. Tu cliente lo recibe en inglés.",
      channel: "Canal", sentVia: "Enviado por", plan: "Tu plan", plans: "Planes", perMonth: "/mes", current: "Tu plan actual",
      allIncluded: "Todo incluido: mensajes de WhatsApp y texto, voz, fotos y almacenamiento. Sin cargos por mensaje ni sorpresas.",
      cardFeeNote: "Pagos con tarjeta: Cuadrix cobra 0.5%, más el procesamiento de Stripe al costo (2.9% + 30¢). Se muestran antes de cobrar.",
      founder: "Precio de fundador: los primeros 1,000 dueños mantienen su precio de por vida.",
      stripeFee: "Procesamiento Stripe (2.9% + 30¢)", cuadrixFee: "Cuadrix (0.5%)", ifCard: "Si paga con tarjeta",
      seePlans: "Ver planes",
      todayTitle: "Para hoy", todaySub: "Clientes a los que conviene escribir hoy", todayEmpty: "Todo al día. Nadie te espera hoy.",
      todayWrite: "Escribir", todayDone: "Listo", todayEstimate: "Estimado", todayInvoice: "Factura sin pagar",
      todayViewed: "Lo vio", todayNotViewed: "No lo ha abierto", followSent: "Recordatorio enviado a",
      reportLink: "Tu negocio: cuánto ganaste y de dónde", reportTitle: "Tu negocio",
      reportThisMonth: "Este mes", reportLastMonth: "Mes pasado", reportThisYear: "Este año",
      reportCollected: "Cobrado", reportOwedNow: "Te deben hoy", reportByMethod: "Cómo te pagaron",
      reportEstimates: "Estimados", reportSent: "Enviados", reportWon: "Ganados", reportWaiting: "Esperando respuesta",
      reportAverageJob: "Trabajo promedio", reportFees: "Comisiones de pago con tarjeta",
      reportSources: "De dónde vienen tus clientes", reportSourcesHelp: "Clientes nuevos y lo que te pagaron. Anota \"¿Cómo te encontró?\" en cada cliente.",
      reportNothing: "Todavía no hay números para este periodo.",
      sourceLabel: "¿Cómo te encontró?", sourceUnknown: "No sé",
      historyTitle: "Historial", totalPaid: "Pagado", stillOwed: "Debe", jobsWon: "Trabajos",
      addNote: "Agregar nota", notePh: "Ej: Llamó, quiere empezar en marzo", noteSaved: "Nota guardada",
      historyEstimateSent: "Estimado enviado", historyEstimateAccepted: "Aceptó el estimado", historyEstimateDeclined: "Rechazó el estimado",
      historyInvoice: "Factura", historyPaid: "Pagó", historyNote: "Nota", newEstimateFor: "Nuevo estimado",
      seeAsCustomer: "Vista del cliente", custViewHint: "Así lo ve tu cliente en su teléfono, en inglés.",
      askDeposit: "Pedir un depósito primero", depositHelp: "El cliente paga esta parte ahora. Cuando termines el trabajo, cobras el resto.",
      createDeposit: "Crear factura de depósito", depositDone: "Depósito", finalInvoice: "Factura final (menos el depósito)",
    },
    en: {
      tabHome: "Home", tabEstimate: "Estimate", tabMessages: "Messages", tabMoney: "Payments",
      morning: "Good morning", afternoon: "Good afternoon", evening: "Good evening",
      todayJobs: "Today's jobs", toCollect: "To collect", collectedWeek: "Collected (week)",
      jobsToday: "jobs today", newEstimate: "New estimate", newEstimateSub: "Speak in Spanish",
      collect: "Collect", messages: "Messages", schedule: "Today's schedule",
      scheduled: "Scheduled", onTheWay: "On the way", inProgress: "Working", done: "Done",
      crew: "Crew", weekly: "Weekly", biweekly: "Every 2 weeks", monthly: "Monthly", oneTime: "One time",
      estimateTitle: "Voice estimate", estimateIntro: "Describe the job in Spanish, the way you'd tell a coworker. Cuadrix writes a professional English estimate for your customer.",
      tapToTalk: "Tap to talk", listening: "Listening… tap to stop", orType: "or type here",
      placeholder: PAINT ? "E.g.: Pintar 2 cuartos de 12 por 14 con el techo, 2 puertas y 3 ventanas" : "E.g.: Cortar el césped y las orillas, poner 4 yardas de mulch en el frente, cada semana",
      examples: "Examples", customer: "Customer", generate: "Create estimate", aiWorking: "Cuadrix is preparing your estimate",
      aiStep1: "Understanding the job…", aiStep2: "Calculating prices…", aiStep3: "Writing professional English…",
      whatAiUnderstood: "What Cuadrix understood", tapPrice: "Tap a price to change it",
      customerSees: "Your customer gets this, in English", sendEstimate: "Send estimate",
      makeInvoice: "Turn into invoice", startOver: "Start another", total: "Total", addLine: "Add",
      estimateSent: "Estimate sent to", needDescription: "Describe the job first",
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
      customers: "Customers", customersSub: "Tap to message", modeVoice: "Voice", modeCalc: "Calculator",
      pickTrade: "Pick the trade", trades30: "30 trades. Enter measurements and the app works out materials and price.",
      changeTrade: "Change trade", calcEmpty: "Enter measurements to see the calculation.", useInEstimate: "Use in estimate",
      customJob: "This trade uses your own lines. In the demo, try another trade or use voice.",
      sendVia: "How do you send it?", sendViaSub: "It goes from your number. Your customer gets it in English.",
      channel: "Channel", sentVia: "Sent by", plan: "Your plan", plans: "Plans", perMonth: "/mo", current: "Your current plan",
      allIncluded: "Everything included: WhatsApp and text messages, voice, photos and storage. No per-message fees or surprises.",
      cardFeeNote: "Card payments: Cuadrix charges 0.5%, plus Stripe processing at cost (2.9% + 30¢). Shown before you collect.",
      founder: "Founder price: the first 1,000 owners keep their price for life.",
      stripeFee: "Stripe processing (2.9% + 30¢)", cuadrixFee: "Cuadrix (0.5%)", ifCard: "If paid by card",
      seePlans: "See plans",
      todayTitle: "For today", todaySub: "Customers worth messaging today", todayEmpty: "All caught up. Nobody is waiting on you today.",
      todayWrite: "Message", todayDone: "Done", todayEstimate: "Estimate", todayInvoice: "Unpaid invoice",
      todayViewed: "Viewed it", todayNotViewed: "Hasn't opened it", followSent: "Reminder sent to",
      reportLink: "Your business: what you made and where it came from", reportTitle: "Your business",
      reportThisMonth: "This month", reportLastMonth: "Last month", reportThisYear: "This year",
      reportCollected: "Collected", reportOwedNow: "Owed to you now", reportByMethod: "How you got paid",
      reportEstimates: "Estimates", reportSent: "Sent", reportWon: "Won", reportWaiting: "Waiting for an answer",
      reportAverageJob: "Average job", reportFees: "Card payment fees",
      reportSources: "Where your customers come from", reportSourcesHelp: "New customers and what they paid you. Fill in \"How did they find you?\" on each customer.",
      reportNothing: "No numbers for this period yet.",
      sourceLabel: "How did they find you?", sourceUnknown: "Don't know",
      historyTitle: "History", totalPaid: "Paid", stillOwed: "Owes", jobsWon: "Jobs",
      addNote: "Add note", notePh: "E.g.: Called, wants to start in March", noteSaved: "Note saved",
      historyEstimateSent: "Estimate sent", historyEstimateAccepted: "Accepted the estimate", historyEstimateDeclined: "Declined the estimate",
      historyInvoice: "Invoice", historyPaid: "Paid", historyNote: "Note", newEstimateFor: "New estimate",
      seeAsCustomer: "Customer view", custViewHint: "This is what your customer sees on their phone, in English.",
      askDeposit: "Ask for a deposit first", depositHelp: "The customer pays this part now. When the job is done, you bill the rest.",
      createDeposit: "Create deposit invoice", depositDone: "Deposit", finalInvoice: "Final invoice (less the deposit)",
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
    // Painting jobs (used by the ?oficio=pintura demo)
    int_room: { es: "Pintar cuartos por dentro", en: "Interior painting (walls)", unitEs: "cuarto", unitEn: "room", price: 450 },
    ceiling:  { es: "Pintar techos", en: "Ceiling painting", price: 350 },
    trim:     { es: "Molduras, puertas y marcos", en: "Trim, doors and frames", price: 400 },
    ext_house:{ es: "Pintura exterior de la casa", en: "Exterior house painting", price: 4800 },
    cabinets: { es: "Pintar gabinetes de cocina", en: "Kitchen cabinet painting", price: 3200 },
    deck_stain:{ es: "Lavar y sellar el deck", en: "Deck wash and stain", price: 750 },
    drywall_fix:{ es: "Resanar paredes (drywall)", en: "Drywall patch and repair", price: 300 },
    visit:    { es: "Visita para estimado", en: "Estimate visit", price: 0 },
    deposit:  { es: "Depósito", en: "Deposit", price: 0 },
    lessdeposit: { es: "Menos depósito", en: "Less deposit", price: 0 },
  };
  const SOURCES = {
    referral: { es: "Recomendado", en: "Referral" }, repeat: { es: "Ya era cliente", en: "Repeat customer" },
    facebook: { es: "Facebook", en: "Facebook" }, google: { es: "Google", en: "Google" }, nextdoor: { es: "Nextdoor", en: "Nextdoor" },
    sign: { es: "Letrero o camioneta", en: "Yard sign or truck" }, other: { es: "Otro", en: "Other" },
  };

  /* Trade calculators: the same packs as the real app (demo-packs.js). */
  const PACKLIB = window.CuadrixPacks || { PACKS: [], MATERIALS: {}, TRADE_INFO: {}, runPack: () => ({ lines: [], summary: { es: "", en: "" } }) };
  for (const [k, m] of Object.entries(PACKLIB.MATERIALS)) if (!SERVICES[k]) SERVICES[k] = { es: m.es, en: m.en, price: m.cents / 100 };
  const PLANS = [
    { id: "solo", name: "Solo", price: 39, users: { es: "1 usuario", en: "1 user" } },
    { id: "cuadrilla", name: "Cuadrilla", price: 99, users: { es: "Hasta 5 usuarios", en: "Up to 5 users" } },
    { id: "empresa", name: "Empresa", price: 199, users: { es: "Hasta 15 usuarios, luego $5 por usuario extra", en: "Up to 15 users, then $5 per extra user" } },
  ];
  const CUADRIX_FEE = 0.005; // 0.5% on card payments
  const cardFees = (total) => {
    const stripe = Math.round((total * 0.029 + 0.3) * 100) / 100;
    const ours = Math.round(total * CUADRIX_FEE * 100) / 100;
    return { stripe, ours, net: Math.round((total - stripe - ours) * 100) / 100 };
  };
  const CHANNELS = {
    whatsapp: { es: "WhatsApp", en: "WhatsApp", icon: "🟢" },
    sms: { es: "Texto", en: "Text", icon: "💬" },
    email: { es: "Correo", en: "Email", icon: "✉️" },
  };

  const FREQ = {
    weekly:   { es: "Semanal", en: "Weekly service" },
    biweekly: { es: "Cada 2 semanas", en: "Every-other-week service" },
    monthly:  { es: "Mensual", en: "Monthly service" },
    once:     { es: "Una vez", en: "One-time service" },
  };

  const EXAMPLES = PAINT ? [
    "Pintar 3 cuartos de 12 por 14, con el techo, 2 puertas y 2 ventanas cada uno.",
    "Pintar por fuera una casa de 2,500 pies cuadrados de dos pisos.",
    "Pintar la sala de 16 por 20 con primer, 1 puerta y 3 ventanas.",
    "Lavar a presión y sellar un deck de 300 pies cuadrados.",
    "Poner drywall nuevo en un cuarto de 10 por 12, con cinta y masilla.",
    "Deck nuevo de 12 por 16 de madera.",
    "Piso laminado de 400 pies cuadrados, quitar la alfombra vieja.",
  ] : [
    "Cortar el césped y las orillas, poner 4 yardas de mulch en el frente. Cada semana.",
    "Limpieza profunda de una casa de 3 cuartos y 2 baños, incluye horno y refrigerador.",
    "Limpiar las hojas del patio de atrás, podar los arbustos y limpiar las canaletas.",
    "Limpieza de casa cada dos semanas, 2 baños y 12 ventanas.",
    "Pintar por fuera una casa de 3,000 pies cuadrados.",
    "Cerca de madera de 150 pies con 2 puertas.",
    "Losa de concreto de 20 por 10, quitar el concreto viejo.",
    "Cambiar el calentador de agua.",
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
    rain:    PAINT ? { en: "Thursday works. Could you also paint the front door while you're here?", es: "El jueves está bien. ¿Podrían también pintar la puerta de enfrente ya que están aquí?" }
                   : { en: "Thursday works. Could you also trim the hedges by the driveway?", es: "El jueves está bien. ¿Podrían también podar los arbustos junto a la entrada?" },
    followup:{ en: "Thanks for the reminder! I'll look at it tonight and let you know.", es: "¡Gracias por recordarme! Lo reviso esta noche y le aviso." },
    pay:     { en: "Got it, I'll pay it tonight. Thanks!", es: "Entendido, la pago esta noche. ¡Gracias!" },
    onway:   { en: "Great, the side gate is unlocked.", es: "Perfecto, la puerta del costado está abierta." },
    done:    { en: "Looks amazing, thank you!", es: "Se ve increíble, ¡gracias!" },
    estimate:{ en: "This looks good. When can you start?", es: "Se ve bien. ¿Cuándo pueden empezar?" },
    generic: { en: "Sounds good, thank you!", es: "Me parece bien, ¡gracias!" },
  };

  /* ---------------- Sample data ---------------- */
  function shortDate(ts) { return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" }); }
  // Keeps "this month" sample money inside the current month, whatever day the demo is opened.
  // Things still waiting (unpaid invoices, unanswered estimates) keep their real age for "Para hoy".
  function fit(d) { const dom = new Date().getDate(); return d <= 16 ? Math.min(d, Math.max(0, dom - 1)) : d; }
  // An invoice d days ago; paid ones are paid p days ago (default: same day).
  function inv(id, cust, items, d, status, method, extra) {
    const ts = Date.now() - (status === "paid" ? fit(d) : d) * DAY;
    const o = { id, cust, items, date: shortDate(ts), ts, status };
    if (status === "paid") { o.method = method; o.paidTs = Date.now() - fit((extra && extra.paidDays != null) ? extra.paidDays : d) * DAY; o.paidAt = shortDate(o.paidTs); }
    return Object.assign(o, extra || {});
  }
  // A sent estimate d days ago. status: sent | accepted | declined. decided = days ago they answered.
  function est(id, cust, es, en, total, d, status, extra) {
    const o = { id, cust, title: { es, en }, total, sentTs: Date.now() - (status === "sent" ? d : fit(d)) * DAY, status, viewed: status !== "sent" };
    if (extra && extra.decided != null) o.decidedTs = Date.now() - fit(extra.decided) * DAY;
    else if (status !== "sent") o.decidedTs = o.sentTs + DAY;
    return Object.assign(o, extra || {});
  }

  function seedPainting() {
    return {
      customers: [
        { id: "c1", name: "Sarah Mitchell", phone: "(914) 555-0142", address: "14 Oak Ridge Rd, Scarsdale", color: "#0ea5e9", autopay: false, channel: "whatsapp", source: "referral", since: 30 },
        { id: "c2", name: "David Chen", phone: "(914) 555-0199", address: "220 Palmer Ave, Larchmont", color: "#8b5cf6", autopay: false, channel: "sms", source: "google", since: 20 },
        { id: "c3", name: "Linda Romano", phone: "(914) 555-0113", address: "7 Birch Ln, White Plains", color: "#f97316", autopay: false, channel: "whatsapp", source: "facebook", since: 9 },
        { id: "c4", name: "James Carter", phone: "(914) 555-0175", address: "41 Elm St, Rye", color: "#ec4899", autopay: false, channel: "whatsapp", source: "repeat", since: 200 },
        { id: "c5", name: "Emily Park", phone: "(914) 555-0128", address: "3 Hillside Ct, Mamaroneck", color: "#14b8a6", autopay: false, channel: "sms", source: "nextdoor", since: 6 },
        { id: "c6", name: "Karen Walsh", phone: "(914) 555-0164", address: "88 Pelham Rd, New Rochelle", color: "#eab308", autopay: false, channel: "sms", source: "sign", since: 28 },
      ],
      jobs: [
        { id: "j1", cust: "c1", time: "8:00", ampm: "AM", svc: ["int_room", "ceiling"], price: 2500, freq: "once", crew: "Pedro y José", status: "inProgress", note: { es: "Día 2 de 3", en: "Day 2 of 3" }, depInv: "INV-1043", deposit: 1250 },
        { id: "j2", cust: "c3", time: "9:00", ampm: "AM", svc: ["cabinets"], price: 3200, freq: "once", crew: OWNER + " y Ana", status: "scheduled" },
        { id: "j3", cust: "c5", time: "1:00", ampm: "PM", svc: ["visit"], price: 0, freq: "once", crew: OWNER, status: "scheduled" },
        { id: "j4", cust: "c2", time: "3:30", ampm: "PM", svc: ["drywall_fix"], price: 300, freq: "once", crew: "Pedro y José", status: "scheduled" },
      ],
      invoices: [
        inv("INV-1044", "c3", [["deposit", 1, 1600]], 4, "unpaid", null, { kind: "deposit", estId: "EST-2048" }),
        inv("INV-1043", "c1", [["deposit", 1, 1250]], 9, "paid", "card", { kind: "deposit", estId: "EST-2047", paidDays: 6 }),
        inv("INV-1042", "c6", [["int_room", 2, 450], ["trim", 1, 250]], 16, "overdue"),
        inv("INV-1041", "c4", [["ext_house", 1, 4800], ["trim", 1, 900]], 12, "paid", "check", { paidDays: 10 }),
        inv("INV-1040", "c2", [["deck_stain", 1, 750]], 14, "paid", "zelle", { paidDays: 13 }),
        inv("INV-1039", "c4", [["deck_stain", 1, 1100]], 45, "paid", "cash"),
        inv("INV-1038", "c1", [["drywall_fix", 1, 300]], 38, "paid", "venmo"),
        inv("INV-1037", "c4", [["int_room", 4, 450], ["ceiling", 1, 350]], 150, "paid", "check"),
      ],
      estimates: [
        est("EST-2050", "c5", "Pintura exterior, casa de 2 pisos", "Exterior painting, 2-story house", 5200, 4, "sent", { viewed: true }),
        est("EST-2049", "c2", "Sala, comedor y pasillo", "Living room, dining room and hallway", 1850, 6, "sent", { viewed: false }),
        est("EST-2048", "c3", "Gabinetes de cocina", "Kitchen cabinets", 3200, 7, "accepted", { decided: 5 }),
        est("EST-2047", "c1", "3 cuartos con techos", "3 bedrooms with ceilings", 2500, 12, "accepted", { decided: 10 }),
        est("EST-2046", "c6", "2 cuartos y molduras", "2 bedrooms and trim", 1150, 27, "accepted", { decided: 25 }),
        est("EST-2045", "c4", "Pintura exterior y molduras", "Exterior painting and trim", 5700, 22, "accepted", { decided: 20 }),
        est("EST-2044", "c2", "Deck nuevo de madera", "New wood deck", 6400, 19, "declined", { decided: 15 }),
        est("EST-2043", "c2", "Lavar y sellar el deck", "Deck wash and stain", 750, 18, "accepted", { decided: 17 }),
      ],
      notes: {
        c1: [{ es: "Quiere el mismo color (Agreeable Gray) en el pasillo. Darle precio al terminar.", ts: Date.now() - 2 * DAY }],
        c5: [{ es: "La vecina de Sarah. Quiere empezar en primavera, antes de mayo.", ts: Date.now() - 4 * DAY }],
      },
      threads: {
        c1: [
          { from: "me", es: "Buenos días, vamos en camino. Llegamos en unos 15 minutos.", en: "Good morning, we're on our way. We'll arrive in about 15 minutes.", t: "7:40 AM", ch: "whatsapp" },
          { from: "them", en: "The bedrooms look amazing! Could you use the same color in the hallway?", es: "¡Los cuartos se ven increíbles! ¿Podrían usar el mismo color en el pasillo?", t: "7:52 AM", unread: true, ch: "whatsapp" },
        ],
        c3: [
          { from: "me", es: "Mañana a las 9 empezamos con los gabinetes. Por favor vacíe los de arriba.", en: "Tomorrow at 9 we start on the cabinets. Please empty the upper ones.", t: "Yesterday", ch: "whatsapp" },
          { from: "them", en: "Will do! Do I need to be home the whole time?", es: "¡Claro! ¿Tengo que estar en casa todo el tiempo?", t: "Yesterday", unread: true, ch: "whatsapp" },
        ],
        c6: [
          { from: "them", en: "Hi, sorry for the delay. I'll pay the invoice this week.", es: "Hola, perdón por la demora. Pago la factura esta semana.", t: "Mon" },
        ],
        c2: [
          { from: "them", en: "Can you come in the afternoon to patch the walls?", es: "¿Pueden venir en la tarde a resanar las paredes?", t: "Mon" },
          { from: "me", es: "Sí, claro. Nos vemos a las 3:30.", en: "Yes, of course. See you at 3:30.", t: "Mon" },
        ],
      },
      nextInv: 1045,
      nextEst: 2051,
      estCust: "c5",
    };
  }

  function seedLandscaping() {
    return {
      customers: [
        { id: "c1", name: "Sarah Mitchell", phone: "(914) 555-0142", address: "14 Oak Ridge Rd, Scarsdale", color: "#0ea5e9", autopay: true, channel: "sms", source: "referral", since: 90 },
        { id: "c2", name: "David Chen", phone: "(914) 555-0199", address: "220 Palmer Ave, Larchmont", color: "#8b5cf6", autopay: false, channel: "sms", source: "google", since: 60 },
        { id: "c3", name: "Linda Romano", phone: "(914) 555-0113", address: "7 Birch Ln, White Plains", color: "#f97316", autopay: false, channel: "whatsapp", source: "facebook", since: 12 },
        { id: "c4", name: "James Carter", phone: "(914) 555-0175", address: "41 Elm St, Rye", color: "#ec4899", autopay: false, channel: "whatsapp", source: "nextdoor", since: 25 },
        { id: "c5", name: "Emily Park", phone: "(914) 555-0128", address: "3 Hillside Ct, Mamaroneck", color: "#14b8a6", autopay: false, channel: "sms", source: "sign", since: 8 },
      ],
      jobs: [
        { id: "j1", cust: "c1", time: "8:00", ampm: "AM", svc: ["mow", "edge"], price: 75, freq: "weekly", crew: "Pedro y José", status: "done" },
        { id: "j2", cust: "c3", time: "9:30", ampm: "AM", svc: ["leaves", "shrubs"], price: 295, freq: "once", crew: "Pedro y José", status: "inProgress" },
        { id: "j3", cust: "c2", time: "10:00", ampm: "AM", svc: ["house"], price: 150, freq: "biweekly", crew: "María y Rosa", status: "scheduled" },
        { id: "j4", cust: "c5", time: "12:30", ampm: "PM", svc: ["mow", "edge"], price: 70, freq: "weekly", crew: "Pedro y José", status: "scheduled" },
        { id: "j5", cust: "c4", time: "2:00", ampm: "PM", svc: ["deep", "oven"], price: 320, freq: "once", crew: "María y Rosa", status: "scheduled" },
      ],
      invoices: [
        inv("INV-1043", "c1", [["mow", 1, 55], ["edge", 1, 20]], 4, "paid", "card", { autopay: true }),
        inv("INV-1042", "c2", [["house", 1, 150]], 7, "paid", "zelle"),
        inv("INV-1041", "c4", [["windows", 15, 8], ["baths", 2, 30]], 15, "overdue"),
        inv("INV-1040", "c3", [["gutters", 1, 140], ["leaves", 1, 175]], 8, "unpaid"),
        inv("INV-1039", "c5", [["mow", 1, 50], ["edge", 1, 20]], 11, "paid", "cash"),
        inv("INV-1038", "c1", [["mow", 1, 55], ["edge", 1, 20]], 11, "paid", "card", { autopay: true }),
        inv("INV-1037", "c2", [["house", 1, 150]], 21, "paid", "check"),
      ],
      estimates: [
        est("EST-2050", "c5", "Limpieza de primavera", "Spring cleanup", 450, 5, "sent", { viewed: true }),
        est("EST-2049", "c4", "Limpieza profunda", "Deep cleaning", 320, 18, "accepted", { decided: 16 }),
        est("EST-2048", "c3", "Hojas, arbustos y canaletas", "Leaves, shrubs and gutters", 435, 10, "accepted", { decided: 9 }),
      ],
      notes: {},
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
      estCust: "c3",
    };
  }

  function seed() {
    const d = PAINT ? seedPainting() : seedLandscaping();
    d.customers.forEach((c) => { c.createdTs = Date.now() - fit(c.since || 0) * DAY; });
    const estCust = d.estCust; delete d.estCust;
    return Object.assign({
      lang: "es",
      tab: "home",
      invoiceFilter: "all",
      est: { text: "", cust: estCust, stage: "input", lines: [], freq: "once", hours: 0, id: null, sent: false, mode: "voice", trade: null, values: {} },
      plan: "cuadrilla",
      view: null,
      chatMode: "owner",
      drafts: {},
      reportPeriod: "month",
    }, d);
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
    const s = norm(raw).replace(/(\d),(\d{3})\b/g, "$1$2");
    const lines = [];
    const add = (key, q, price) => lines.push({ key, q: q || 1, p: price != null ? price : SERVICES[key].price });
    const has = (re) => re.test(s);

    let freq = "once";
    if (has(/cada (dos|2) semanas|quincenal|semana por medio/)) freq = "biweekly";
    else if (has(/cada semana|semanal|todas las semanas|weekly/)) freq = "weekly";
    else if (has(/cada mes|mensual/)) freq = "monthly";

    const bedrooms = qty(s, "(?:cuartos?|recamaras?|habitaciones?|dormitorios?|bedrooms?)");
    const big = has(/grande|enorme/);

    // Landscaping
    if (has(/limpieza de primavera|spring/)) add("spring");
    if (has(/cesped|pasto|zacate|grama|cortar|yarda(?! de mulch)|lawn|mow|grass/) && !has(/limpieza de primavera/)) add("mow", 1, big ? 75 : 55);
    if (has(/orilla|borde|filo|trimmer|edg/)) add("edge");
    if (has(/mulch|mantillo|corteza/)) add("mulch", qty(s, "(?:yardas?|yd)") || 3);
    if (has(/hoja|leaves|leaf/)) add("leaves", 1, big ? 250 : 175);
    if (has(/arbust|seto|podar|poda|shrub|hedge|bush/)) add("shrubs");
    if (has(/maleza|hierba mala|deshierb|yerba|weed/)) add("weeds");
    if (has(/canaleta|gotera|desague|gutter/)) add("gutters");

    // Cleaning
    const cleaning = has(/limpi|clean|maid/) && !has(/hoja|canaleta|cesped|pasto|leaves|leaf|gutter/) || has(/limpieza (de casa|profunda|de mudanza|de oficina)|house ?clean|deep clean/);
    if (cleaning) {
      let base = "house";
      if (has(/profund|deep/)) base = "deep";
      if (has(/mudanza|move ?out/)) base = "moveout";
      if (has(/oficina|office/)) base = "office";
      let p = SERVICES[base].price;
      if (bedrooms && bedrooms > 2) p += (bedrooms - 2) * 25;
      add(base, 1, p);
    }
    const baths = qty(s, "(?:banos?|bathrooms?|baths?)");
    if (baths && cleaning) add("baths", baths);
    const wins = qty(s, "(?:ventanas?|windows?)") || (has(/ventana|window/) ? 10 : null);
    if (wins) add("windows", wins);
    if (has(/horno|oven/)) add("oven");
    if (has(/refri|refrigerador|nevera|fridge/)) add("fridge");

    const hours = qty(s, "(?:horas?|hrs?)");
    if (!lines.length) { if (!hours) return null; add("labor", hours); }

    return { lines, freq, hours: lines.some((l) => l.key === "labor") ? 0 : hours || 0, bedrooms };
  }

  /* ---------------- Describe any trade: route the words to that trade's calculator ---------------- */
  // Keywords are matched on lowercase text without accents, in Spanish and English.
  // Order matters: the first trade that matches wins.
  const TRADE_WORDS = [
    ["painting", /pint(ar|ura|amos|en)|paint/],
    ["windows_doors", /(cambiar|instalar|reemplazar|poner|install|replace|new)\b.{0,25}(ventanas?|puertas?|windows?|doors?)/],
    ["roofing", /techo nuevo|tejas?\b|shingle|\broof|techar|(cambiar|reparar|arreglar) (el )?techo/],
    ["fencing", /cerca|barda|fence/],
    // Before decks and concrete: "lavar a presión el deck" is a pressure-washing job.
    ["pressure_washing", /presion|pressure|power ?wash|hidrolav/],
    ["pavers", /adoquin|paver|muro de contencion|retaining wall/],
    ["concrete", /concret|cemento|losa|banqueta|slab|sidewalk/],
    ["drywall", /drywall|tablaroca|sheetrock/],
    ["flooring", /\bpiso|floor|laminad|alfombra|carpet|hardwood/],
    ["tile", /azulejo|loseta|\btile|ceramica/],
    ["decks", /\bdeck|terraza/],
    ["siding", /siding|revestimiento/],
    ["gutters", /(instalar|nuevas?|cambiar|install|new|replace)\b.{0,20}(canaletas?|gutters?)/],
    ["framing", /framing|estructura|levantar paredes|frame/],
    // "Limpieza de mudanza" is a cleaning job, not a move.
    ["moving", /^(?!.*(limpi|clean)).*(mudanza|mudar|\bmovers?\b|\bmoving\b|piano)/],
    ["demolition", /demol|tumbar|derribar|tear out/],
    ["junk_removal", /basura|junk|escombro|haul away|cacharros|tiliches/],
    ["tree_service", /arbol|arboles|tree|tocon|stump/],
    ["masonry", /ladrillo|\bblock|bloque|estuco|stucco|brick/],
    ["insulation", /aislamiento|aislante|insulat/],
    ["plumbing", /plomer|calentador|inodoro|escusado|fuga|drenaje|plumb|toilet|water heater|leak|faucet|triturador|regadera/],
    ["electrical", /electric|contacto|enchufe|outlet|lampara|ventilador|breaker|panel electrico|cargador/],
    ["hvac", /aire acondicionado|calefac|mini ?split|hvac|furnace|\ba\/?c\b|termostato/],
    ["pools", /alberca|piscina|\bpool/],
    ["irrigation", /riego|aspersor|sprinkler|irrigat/],
    ["handyman", /handyman|montar (la )?tele|colgar|armar muebles|tv mount/],
  ];
  const FLAT_WORDS = {
    plumbing: { water_heater: /calentador|water heater/, toilet: /inodoro|escusado|toilet/, faucet: /llave|faucet|grifo/, disposal: /triturador|disposal/, shower_valve: /regadera|shower/, drain: /drenaje|destapar|drain|clog/, leak: /fuga|leak/ },
    electrical: { gfci: /gfci/, outlet: /contacto|enchufe|outlet/, fixture: /lampara|fixture|light/, fan: /ventilador|\bfan/, smoke: /humo|smoke/, circuit: /circuito|circuit/, ev_charger: /cargador|charger/, panel: /panel/ },
    hvac: { mini_split: /mini ?split/, system: /sistema nuevo|new system|(cambiar|reemplazar|replace).{0,20}(aire|a\/?c|system)/, furnace_tuneup: /calefac|furnace/, thermostat: /termostato|thermostat/, duct_cleaning: /ducto|duct/, ac_tuneup: /mantenimiento|tune|servicio|service/ },
    pools: { opening: /abrir|opening|open/, closing: /cerrar|closing|close/, green: /verde|green/, pump: /bomba|pump/, weekly: /semanal|weekly|limpi|clean/ },
    irrigation: { controller: /controlador|timer|controller/, head: /aspersor|cabeza|head/, valve: /valvula|valve/, winterize: /invierno|winteriz/, backflow: /backflow/, startup: /arranc|startup|start up/, zone: /zona|zone/ },
    handyman: { tv_mount: /tele|\btv\b/, drywall_patch: /hoyo|agujero|hole|patch|resanar/, furniture: /mueble|furniture/, door_adjust: /puerta|door/, caulk: /silicon|caulk/, shelf: /repisa|shelf/, pictures: /cuadro|picture/ },
  };
  const UNIT_AREA = "(?:pies cuadrados|pies2|pies²|pie cuadrado|sq\\.? ?ft|sqft|square f(?:ee|oo)t|ft2|ft²)";
  const UNIT_M2 = "(?:metros cuadrados|m2|m²)";
  const UNIT_LIN = "(?:pies lineales|linear f(?:ee|oo)t|pies de largo|pies|feet|foot|ft)";

  function readMeasures(s) {
    const n = (re) => { const m = s.match(re); return m ? toNum(m[1]) : null; };
    let area = qty(s, UNIT_AREA);
    const m2 = qty(s, UNIT_M2);
    if (!area && m2) area = Math.round(m2 * 10.764);
    const dims = s.match(/(\d+(?:\.\d+)?)\s*(?:x|por|by)\s*(\d+(?:\.\d+)?)/);
    const sWithoutArea = s.replace(new RegExp(NUM + "\\s*" + UNIT_AREA, "g"), "");
    return {
      area,
      length: dims ? +dims[1] : null,
      width: dims ? +dims[2] : null,
      linear: dims ? null : qty(sWithoutArea, UNIT_LIN),
      doors: qty(s, "(?:puertas?|doors?)"),
      gates: qty(s, "(?:puertas? de (?:la )?cerca|portones?|gates?)"),
      windows: qty(s, "(?:ventanas?|windows?)"),
      rooms: qty(s, "(?:cuartos?|recamaras?|habitaciones?|rooms?|bedrooms?)"),
      baths: qty(s, "(?:banos?|bathrooms?|baths?)"),
      trees: qty(s, "(?:arboles?|trees?)"),
      stories: n(/(\d+|dos|two) (?:pisos|plantas|stories|story)/) || (/dos pisos|two.story|2.story/.test(s) ? 2 : null),
      house: /\bcasa|house|home|vivienda/.test(s),
      exterior: /exterior|afuera|fuera de|outside|por fuera/.test(s),
      remove: /quitar|remover|retirar|tumbar|remove|tear/.test(s),
      count: n(/\b(\d+|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\b/),
    };
  }

  // Turns what the owner said into the calculator's measurements. Returns null if no trade was recognised.
  function describeToPack(raw) {
    const s = norm(raw).replace(/(\d),(\d{3})\b/g, "$1$2");
    const hit = TRADE_WORDS.find(([, re]) => re.test(s));
    if (!hit) return null;
    const trade = hit[0];
    const pack = packFor(trade);
    if (!pack) return null;
    const m = readMeasures(s);
    const v = {};
    const notes = [];
    const sideFromArea = (a) => Math.round(Math.sqrt(a));
    const setLW = () => {
      if (m.length && m.width) { v.length = m.length; v.width = m.width; }
      else if (m.area) { v.length = v.width = sideFromArea(m.area); }
    };
    const houseFootprint = () => (m.area ? Math.round(m.area / (m.stories || (m.area > 2000 ? 2 : 1))) : null);

    if (FLAT_WORDS[trade]) {
      let any = false;
      for (const [field, re] of Object.entries(FLAT_WORDS[trade])) {
        if (re.test(s)) { v[field] = m.count && m.count < 20 ? m.count : 1; any = true; break; }
      }
      if (!any) v.hours = 2;
      v.service_call = true;
    } else switch (trade) {
      case "painting":
        if (m.exterior && m.area) {
          v.wall_sqft = Math.round(m.area * 1.1); v.primer = true;
          notes.push({ es: `Casa de ${m.area.toLocaleString("en-US")} pies² → unos ${v.wall_sqft.toLocaleString("en-US")} pies² de pared por fuera`, en: `${m.area.toLocaleString("en-US")} sq ft house → about ${v.wall_sqft.toLocaleString("en-US")} sq ft of exterior wall` });
        } else if (m.area && m.house) {
          v.wall_sqft = Math.round(m.area * 2.5);
          notes.push({ es: `Casa de ${m.area.toLocaleString("en-US")} pies² → unos ${v.wall_sqft.toLocaleString("en-US")} pies² de pared por dentro`, en: `${m.area.toLocaleString("en-US")} sq ft house → about ${v.wall_sqft.toLocaleString("en-US")} sq ft of interior wall` });
        } else if (m.length && m.width) { v.length = m.length; v.width = m.width; }
        else if (m.area) v.wall_sqft = m.area;
        else { v.length = 12; v.width = 14; notes.push({ es: "Sin medidas: usé un cuarto de 12 × 14 pies", en: "No measurements: used a 12 × 14 ft room" }); }
        if (m.rooms && !v.wall_sqft) v.rooms = m.rooms;
        if (m.windows) v.windows = m.windows;
        if (m.doors) v.doors = m.doors;
        if (/techo|ceiling/.test(s) && !m.exterior) v.ceiling = true;
        if (/primer|sellador/.test(s)) v.primer = true;
        break;
      case "concrete": case "decks": case "tile": case "flooring": case "pavers":
        setLW();
        if (trade === "flooring" && m.area && !m.length) { delete v.length; delete v.width; v.area_sqft = m.area; }
        if (trade === "tile" && m.area && !m.length) { delete v.length; delete v.width; v.area_sqft = m.area; }
        if (trade === "pavers" && m.area && !m.length) { delete v.length; delete v.width; v.area_sqft = m.area; }
        if (trade === "flooring") v.material = /laminad/.test(s) ? "laminate" : /alfombra|carpet/.test(s) ? "carpet" : /madera|hardwood/.test(s) ? "hardwood" : "vinyl";
        if (trade === "decks" && /composite|compuesto|trex/.test(s)) v.boards = "composite";
        if (trade === "pavers" && /muro|wall/.test(s)) v.job = "wall";
        if (m.remove) v.remove_old = true;
        break;
      case "drywall":
        if (m.length && m.width) { v.length = m.length; v.width = m.width; } else if (m.area) v.wall_sqft = m.area; else { v.length = 12; v.width = 14; }
        if (m.rooms) v.rooms = m.rooms;
        break;
      case "roofing":
        v.footprint_sqft = houseFootprint() || (m.length && m.width ? m.length * m.width : 1500);
        if (m.area && v.footprint_sqft !== m.area) notes.push({ es: `Casa de ${m.area.toLocaleString("en-US")} pies² en ${m.stories || 2} pisos → techo de ${v.footprint_sqft.toLocaleString("en-US")} pies² de planta`, en: `${m.area.toLocaleString("en-US")} sq ft house on ${m.stories || 2} floors → ${v.footprint_sqft.toLocaleString("en-US")} sq ft roof footprint` });
        if (m.remove || /cambiar|replace/.test(s)) v.layers = 1;
        break;
      case "fencing":
        v.linear_feet = m.linear || 150;
        if (m.gates || m.doors) v.gates = m.gates || m.doors;
        if (/vinil|vinyl/.test(s)) v.material = "vinyl";
        if (m.remove) v.remove_old = true;
        break;
      case "siding": {
        const fp = houseFootprint() || 1200;
        v.perimeter_ft = m.linear || Math.round(4 * Math.sqrt(fp) * 1.15);
        if (m.stories === 2 || (m.area && m.area > 2000)) v.wall_height = 18;
        if (m.windows) v.windows = m.windows;
        if (m.doors) v.doors = m.doors;
        if (m.remove) v.remove_old = true;
        break;
      }
      case "gutters": {
        const fp = houseFootprint();
        v.length_ft = m.linear || (fp ? Math.round(2 * Math.sqrt(fp) * 1.6) : 140);
        if (m.stories === 2 || (m.area && m.area > 2000)) v.stories = "2";
        if (/proteccion|guard/.test(s)) v.guards = true;
        if (m.remove) v.remove_old = true;
        break;
      }
      case "framing": v.wall_ft = m.linear || 40; break;
      case "demolition": v.area_sqft = m.area || (m.length && m.width ? m.length * m.width : 200); if (/afuera|outdoor|patio|deck/.test(s)) v.kind = "outdoor"; break;
      case "insulation": v.area_sqft = m.area || 1000; if (/rollo|batt/.test(s)) v.kind = "batts"; break;
      case "masonry":
        v.job = /estuco|stucco/.test(s) ? "stucco" : /ladrillo|brick/.test(s) ? "brick" : "block";
        if (m.area) v.area_sqft = m.area; else if (m.length && m.width) { v.length = m.length; v.height = m.width; } else v.area_sqft = 200;
        break;
      case "pressure_washing":
        if (m.house || /casa|house/.test(s)) v.house_sqft = m.area || 2000;
        if (/entrada|driveway|banqueta|patio|sidewalk/.test(s)) v.flat_sqft = m.house ? 600 : m.area || 600;
        if (/deck|terraza/.test(s)) v.deck_sqft = m.house ? 300 : m.area || 300;
        if (!v.house_sqft && !v.flat_sqft && !v.deck_sqft) v.house_sqft = m.area || 2000;
        if (/sell|seal/.test(s)) v.seal = true;
        break;
      case "tree_service": {
        const n2 = m.trees || 1;
        const size = /grande|large|big|alto/.test(s) ? "large" : /chico|pequeno|small/.test(s) ? "small" : "medium";
        if (/podar|recortar|trim|prune/.test(s) && !m.remove) v["trim_" + size] = n2; else v["remove_" + size] = n2;
        if (/tocon|stump/.test(s)) v.stump_inches = 18 * n2;
        break;
      }
      case "moving":
        if (/piano/.test(s)) v.pianos = 1;
        v.home = m.rooms ? String(Math.min(5, Math.max(1, Math.floor(m.rooms)))) : /estudio|studio/.test(s) ? "1" : m.house ? "3" : v.pianos ? "0" : "2";
        break;
      case "junk_removal": v.load = /camion lleno|full|lleno/.test(s) ? "1" : /media|half|mitad/.test(s) ? "0.5" : "0.25"; break;
      case "windows_doors":
        if (m.windows) v.window = m.windows; else if (/ventana|window/.test(s)) v.window = 1;
        if (/puerta|door/.test(s)) v.ext_door = m.doors || 1;
        break;
    }
    const r = PACKLIB.runPack(pack, v);
    if (!r.lines.length) return null;
    return { trade, values: v, result: r, notes };
  }

  function estimateScopeEN(est, c) {
    const f = FREQ[est.freq].en.toLowerCase();
    const parts = est.lines.map((l) => SERVICES[l.key].en.toLowerCase());
    if (parts.length > 4) return `Thank you for considering ${BIZ}. Based on our measurements at ${c.address}, we propose the materials and labor listed below. All debris will be cleaned up and removed before we leave.`;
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
  function go(tab) { S.tab = tab; S.view = null; S.viewStack = []; sheet = null; save(); render(true); }
  function openView(v) { S.viewStack = (S.viewStack || []).concat(S.view ? [S.view] : []).slice(-8); S.view = v; save(); render(true); }
  function closeView() { S.view = (S.viewStack || []).pop() || null; save(); render(true); }
  function openSheet(s) { sheet = s; render(); }
  function closeSheet() { sheet = null; render(); }

  function pushMsg(cid, msg) {
    if (!S.threads[cid]) S.threads[cid] = [];
    const stored = Object.assign({ t: nowTime(), ch: (S.customers.find((c) => c.id === cid) || {}).channel }, msg);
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
    const inv = Object.assign({ id, cust: cid, items, date: todayShort(), ts: Date.now(), status: "unpaid", autopay: !!c.autopay }, (opts && opts.extra) || {});
    if (c.autopay && opts && opts.allowAutopay) { inv.status = "paid"; inv.method = "card"; inv.paidTs = Date.now(); }
    S.invoices.unshift(inv);
    save();
    return inv;
  }

  function markPaid(invId, method, extra) {
    const inv = S.invoices.find((i) => i.id === invId);
    if (!inv) return;
    inv.status = "paid"; inv.method = method; inv.paidAt = todayShort(); inv.paidTs = Date.now();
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
    const routed = describeToPack(text);
    const parsed = routed ? null : parseJob(text);
    if (!routed && !parsed) {
      S.est.mode = "calc"; S.est.trade = null; save(); render(true);
      toast(S.lang === "es" ? "No reconocí el oficio. Elígelo aquí y pon las medidas." : "I didn't recognise the trade. Pick it here and enter measurements.");
      return;
    }
    if (routed) {
      S.est.lines = routed.result.lines.map((l) => ({ key: l.key, q: l.quantity, p: l.unit_price_cents / 100 }));
      S.est.freq = "once"; S.est.hours = 0;
      S.est.trade = routed.trade; S.est.values = routed.values;
      S.est.notes = [routed.result.summary].concat(routed.notes);
    } else {
      S.est.lines = parsed.lines;
      S.est.freq = parsed.freq;
      S.est.hours = parsed.hours;
      S.est.notes = [];
      S.est.trade = null;
    }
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
    else if (S.view && S.view.type === "report") html = viewReport();
    else if (S.view && S.view.type === "customer") html = viewCustomer(S.view.id);
    else if (S.view && S.view.type === "custview") html = viewCustView(S.view);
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
    const week = S.invoices.filter((i) => i.status === "paid" && i.paidTs && Date.now() - i.paidTs < 7 * DAY).reduce((s, i) => s + invTotal(i), 0);
    const jobs = S.jobs.map((j) => {
      const c = cust(j.cust);
      return `<button class="item" data-act="job" data-v="${j.id}">
        <div class="time"><b>${j.time}</b><span>${j.ampm}</span></div>
        <div class="grow">
          <div class="bold ellipsis">${esc(c.name)}</div>
          <div class="small muted ellipsis">${j.svc.map((k) => svcName(k)).join(" + ")}${j.note ? " · " + esc(j.note[S.lang] || j.note.es) : ""}</div>
          <div class="row" style="gap:6px;margin-top:5px">${statusPill(j.status)}<span class="tiny muted">👷 ${esc(j.crew)}</span></div>
        </div>
        <div class="right"><div class="bold">${j.price ? money(j.price) : "📝"}</div><div class="chev">›</div></div>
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
      <div class="big-actions">
        <button class="primary" data-act="tab" data-v="estimate"><span class="qi">🎙️</span><span>${S.lang === "es" ? "Estimar" : "Estimate"}<small>${t("newEstimateSub")}</small></span></button>
        <button data-act="customers"><span class="qi">👥</span><span>${t("customers")}<small>${S.customers.length}</small></span></button>
        <button data-act="collect"><span class="qi">💵</span><span>${t("collect")}<small>${money(owed)}</small></span></button>
      </div>
      ${followupsHtml()}
      <h2>${t("schedule")}</h2>
      ${jobs}
      <button class="item report-link" data-act="report" style="margin-top:18px"><span class="qi-sm">📊</span><div class="grow"><div class="bold">${t("reportLink")}</div><div class="tiny muted">${t("reportThisMonth")}: ${money(reportNumbers("month").collected)} ${t("reportCollected").toLowerCase()}</div></div><div class="chev">›</div></button>
      <button class="item" data-act="plans"><span class="qi-sm">⭐</span><div class="grow"><div class="bold">${t("plan")}: ${planOf().name} · $${planOf().price}${t("perMonth")}</div><div class="tiny muted">${t("seePlans")}</div></div><div class="chev">›</div></button>
      <div class="demo-note">${t("demoNote")}</div>`;
  }

  /* ---------------- Para hoy: who to get back to (same rules as the real app) ---------------- */
  const ESTIMATE_WAIT_DAYS = 3, INVOICE_WAIT_DAYS = 5;
  const daysSince = (ts) => Math.max(0, Math.floor((Date.now() - ts) / DAY));
  const daysText = (n) => S.lang === "es" ? (n === 1 ? "hace 1 día" : `hace ${n} días`) : (n === 1 ? "1 day ago" : `${n} days ago`);
  function dueFollowups() {
    const out = [];
    const recent = (x) => x.nudgedTs && daysSince(x.nudgedTs) < 3;
    for (const e of S.estimates) {
      if (e.status !== "sent" || recent(e) || daysSince(e.sentTs) < ESTIMATE_WAIT_DAYS) continue;
      out.push({ kind: "estimate", id: e.id, cust: e.cust, total: e.total, title: e.title, days: daysSince(e.sentTs), viewed: e.viewed, score: e.total + (e.viewed ? 2000 : 0) });
    }
    for (const i of S.invoices) {
      if (i.status === "paid" || recent(i) || daysSince(i.ts || Date.now()) < INVOICE_WAIT_DAYS) continue;
      out.push({ kind: "invoice", id: i.id, cust: i.cust, total: invTotal(i), days: daysSince(i.ts), viewed: true, score: invTotal(i) + 10000 });
    }
    return out.sort((a, b) => b.score - a.score);
  }
  function followupsHtml() {
    const items = dueFollowups();
    if (!items.length) return `<h2>📌 ${t("todayTitle")}</h2><div class="empty small">✓ ${t("todayEmpty")}</div>`;
    return `<h2>📌 ${t("todayTitle")} · ${items.length}</h2><div class="tiny muted" style="margin:-6px 0 8px">${t("todaySub")}</div>` + items.map((f) => {
      const c = cust(f.cust);
      const ch = CHANNELS[c.channel || "sms"];
      const label = f.kind === "invoice" ? t("todayInvoice") : t("todayEstimate");
      return `<div class="fu">
        <button class="fu-main" data-act="${f.kind === "invoice" ? "invoice" : "customer"}" data-v="${f.kind === "invoice" ? f.id : f.cust}">
          <div class="grow"><div class="bold ellipsis">${esc(c.name)}</div>
            <div class="tiny muted ellipsis">${label} #${f.id.replace(/^\D+-/, "")}${f.title ? " · " + esc(f.title[S.lang] || f.title.es) : ""} · ${daysText(f.days)}</div>
            <div class="row" style="gap:6px;margin-top:5px">${f.viewed ? `<span class="pill green">👀 ${t("todayViewed")}</span>` : `<span class="pill gray">${t("todayNotViewed")}</span>`}</div></div>
          <div class="bold ${f.kind === "invoice" ? "amber-t" : ""}">${money(f.total)}</div>
        </button>
        <div class="fu-acts"><button class="btn-sm ${c.channel === "whatsapp" ? "wa" : "green"}" data-act="fu-send" data-v="${f.kind}:${f.id}">${ch.icon} ${t("todayWrite")}</button><button class="btn-sm ghost" data-act="fu-done" data-v="${f.kind}:${f.id}">✓ ${t("todayDone")}</button></div>
      </div>`;
    }).join("");
  }
  function findFollow(v) {
    const [kind, id] = v.split(":");
    return kind === "invoice" ? S.invoices.find((i) => i.id === id) : S.estimates.find((e) => e.id === id);
  }

  /* ---------------- Tu negocio: simple numbers an owner can read in 10 seconds ---------------- */
  function periodRange(period) {
    const now = new Date(), y = now.getFullYear(), m = now.getMonth();
    if (period === "year") return [new Date(y, 0, 1).getTime(), new Date(y + 1, 0, 1).getTime()];
    if (period === "last_month") return [new Date(y, m - 1, 1).getTime(), new Date(y, m, 1).getTime()];
    return [new Date(y, m, 1).getTime(), new Date(y, m + 1, 1).getTime()];
  }
  function reportNumbers(period) {
    const [from, to] = periodRange(period);
    const inR = (ts) => ts != null && ts >= from && ts < to;
    const byMethod = {}, paidByCust = {};
    let collected = 0, payments = 0, fees = 0, owed = 0;
    for (const i of S.invoices) {
      const total = invTotal(i);
      if (i.status !== "paid") { owed += total; continue; }
      if (!inR(i.paidTs)) continue;
      collected += total; payments += 1;
      if (i.method === "card") { const f = cardFees(total); fees += f.stripe + f.ours; }
      byMethod[i.method] = (byMethod[i.method] || 0) + total;
      paidByCust[i.cust] = (paidByCust[i.cust] || 0) + total;
    }
    const sent = S.estimates.filter((e) => inR(e.sentTs));
    const won = sent.filter((e) => e.status === "accepted");
    const lost = sent.filter((e) => e.status === "declined");
    const waiting = sent.filter((e) => e.status === "sent");
    const wonSum = won.reduce((x, e) => x + e.total, 0);
    const sources = {};
    for (const c of S.customers) {
      const isNew = inR(c.createdTs), paid = paidByCust[c.id] || 0;
      if (!isNew && !paid) continue;
      const k = c.source || "";
      sources[k] = sources[k] || { customers: 0, paid: 0 };
      if (isNew) sources[k].customers += 1;
      sources[k].paid += paid;
    }
    return {
      collected, payments, owed, fees: Math.round(fees * 100) / 100,
      byMethod: Object.entries(byMethod).sort((a, b) => b[1] - a[1]),
      sent: sent.length, won: won.length, wonSum, waiting: waiting.length,
      closeRate: won.length + lost.length ? Math.round((won.length / (won.length + lost.length)) * 10) : null,
      avgJob: won.length ? Math.round(wonSum / won.length) : 0,
      sources: Object.entries(sources).sort((a, b) => b[1].paid - a[1].paid || b[1].customers - a[1].customers),
    };
  }
  function bar(value, max, cls) { return `<div class="bar"><span class="${cls || ""}" style="width:${max ? Math.max(4, Math.round((value / max) * 100)) : 0}%"></span></div>`; }
  function viewReport() {
    const p = S.reportPeriod || "month";
    const r = reportNumbers(p);
    const periods = [["month", t("reportThisMonth")], ["last_month", t("reportLastMonth")], ["year", t("reportThisYear")]];
    const maxM = r.byMethod.length ? r.byMethod[0][1] : 0;
    const maxS = Math.max(1, ...r.sources.map(([, v]) => v.paid));
    const empty = !r.collected && !r.sent;
    const es = S.lang === "es";
    return `
      <header class="topbar sub"><button class="icon-btn" data-act="back" aria-label="${t("back")}">‹</button><div class="title">📊 ${t("reportTitle")}<small>${esc(BIZ)}</small></div></header>
      <div class="main">
        <div class="chips" style="margin-bottom:12px">${periods.map(([k, l]) => `<button class="chip ${p === k ? "on" : ""}" data-act="period" data-v="${k}">${l}</button>`).join("")}</div>
        ${empty ? `<div class="empty">${t("reportNothing")}</div>` : ""}
        <div class="stats" style="grid-template-columns:1fr 1fr">
          <div class="stat green"><div class="v">${money(r.collected)}</div><div class="l">${t("reportCollected")} · ${r.payments} ${es ? (r.payments === 1 ? "pago" : "pagos") : (r.payments === 1 ? "payment" : "payments")}</div></div>
          <div class="stat amber"><div class="v">${money(r.owed)}</div><div class="l">${t("reportOwedNow")}</div></div>
        </div>
        ${r.byMethod.length ? `<h2>${t("reportByMethod")}</h2><div class="card">${r.byMethod.map(([m, v]) => `<div class="rep-row"><div class="row between"><span class="small bold">${t(m)}</span><span class="small bold">${money(v)}</span></div>${bar(v, maxM)}</div>`).join("")}
          ${r.fees ? `<div class="kv" style="margin-top:6px"><span>${t("reportFees")}</span><span>−${money2(r.fees)}</span></div>` : ""}</div>` : ""}
        <h2>${t("reportEstimates")}</h2>
        <div class="card">
          <div class="stats" style="margin:0;grid-template-columns:1fr 1fr 1fr">
            <div class="stat"><div class="v">${r.sent}</div><div class="l">${t("reportSent")}</div></div>
            <div class="stat green"><div class="v">${r.won}</div><div class="l">${t("reportWon")} · ${money(r.wonSum)}</div></div>
            <div class="stat amber"><div class="v">${r.waiting}</div><div class="l">${t("reportWaiting")}</div></div>
          </div>
          ${r.closeRate != null ? `<div class="small bold" style="margin-top:10px">🎯 ${es ? `Ganas ${r.closeRate} de cada 10 estimados que te contestan` : `You win ${r.closeRate} of every 10 estimates that get an answer`}</div>` : ""}
          ${r.avgJob ? `<div class="kv" style="margin-top:6px"><span>${t("reportAverageJob")}</span><b>${money(r.avgJob)}</b></div>` : ""}
        </div>
        ${r.sources.length ? `<h2>${t("reportSources")}</h2><div class="tiny muted" style="margin:-6px 0 8px">${t("reportSourcesHelp")}</div><div class="card">${r.sources.map(([k, v]) => `<div class="rep-row"><div class="row between"><span class="small bold">${esc(SOURCES[k] ? SOURCES[k][S.lang] : t("sourceUnknown"))}</span><span class="small bold">${money(v.paid)}</span></div>${bar(v.paid, maxS, "blue")}<div class="tiny muted">${v.customers ? (es ? (v.customers === 1 ? "1 cliente nuevo" : `${v.customers} clientes nuevos`) : (v.customers === 1 ? "1 new customer" : `${v.customers} new customers`)) : "&nbsp;"}</div></div>`).join("")}</div>` : ""}
        <div class="demo-note">${t("demoNote")}</div>
      </div>`;
  }

  /* ---------------- Customer page with history ---------------- */
  function customerHistory(cid) {
    const ev = [];
    for (const e of S.estimates.filter((x) => x.cust === cid)) {
      ev.push({ ts: e.sentTs, icon: "📄", label: t("historyEstimateSent"), sub: `#${e.id.replace(/^\D+-/, "")} · ${esc(e.title[S.lang] || e.title.es)}`, amt: e.total });
      if (e.status === "accepted" && e.decidedTs) ev.push({ ts: e.decidedTs, icon: "✅", label: t("historyEstimateAccepted"), sub: `#${e.id.replace(/^\D+-/, "")}`, amt: e.total, cls: "green-t" });
      if (e.status === "declined" && e.decidedTs) ev.push({ ts: e.decidedTs, icon: "✖️", label: t("historyEstimateDeclined"), sub: `#${e.id.replace(/^\D+-/, "")}`, amt: e.total, cls: "muted" });
    }
    for (const i of S.invoices.filter((x) => x.cust === cid)) {
      ev.push({ ts: i.ts || Date.now(), icon: "🧾", label: t("historyInvoice") + (i.kind === "deposit" ? " · " + t("depositDone") : ""), sub: `#${i.id.replace(/^\D+-/, "")}${i.status === "paid" ? "" : " · " + (i.status === "overdue" ? t("overdue") : t("pending"))}`, amt: invTotal(i), act: "invoice", v: i.id });
      if (i.status === "paid") ev.push({ ts: i.paidTs || i.ts, icon: "💵", label: t("historyPaid"), sub: `${t(i.method)} · #${i.id.replace(/^\D+-/, "")}`, amt: invTotal(i), cls: "green-t" });
    }
    for (const n of (S.notes[cid] || [])) ev.push({ ts: n.ts, icon: "📝", label: t("historyNote"), sub: esc(n.es), note: true });
    return ev.sort((a, b) => b.ts - a.ts);
  }
  function viewCustomer(cid) {
    const c = cust(cid);
    const invs = S.invoices.filter((i) => i.cust === cid);
    const paid = invs.filter((i) => i.status === "paid").reduce((x, i) => x + invTotal(i), 0);
    const owes = invs.filter((i) => i.status !== "paid").reduce((x, i) => x + invTotal(i), 0);
    const jobs = S.estimates.filter((e) => e.cust === cid && e.status === "accepted").length;
    const hist = customerHistory(cid).map((h) => `<${h.act ? `button class="hist" data-act="${h.act}" data-v="${h.v}"` : `div class="hist"`}>
        <span class="hist-ico">${h.icon}</span><div class="grow"><div class="small bold">${h.label}</div><div class="tiny muted ${h.note ? "" : "ellipsis"}" style="${h.note ? "white-space:normal" : ""}">${h.sub}</div><div class="tiny muted">${shortDate(h.ts)}</div></div>
        ${h.amt != null ? `<div class="small bold ${h.cls || ""}">${money(h.amt)}</div>` : ""}</${h.act ? "button" : "div"}>`).join("");
    const srcOpts = `<option value="">${t("sourceUnknown")}</option>` + Object.entries(SOURCES).map(([k, v]) => `<option value="${k}" ${c.source === k ? "selected" : ""}>${v[S.lang]}</option>`).join("");
    return `
      <header class="topbar sub"><button class="icon-btn" data-act="back" aria-label="${t("back")}">‹</button>
        <div class="avatar" style="background:${c.color};width:36px;height:36px;font-size:13px">${initials(c.name)}</div>
        <div class="title ellipsis">${esc(c.name)}<small>${esc(c.phone)}</small></div></header>
      <div class="main">
        <div class="small muted">📍 ${esc(c.address)}</div>
        <div class="stats" style="margin-top:10px">
          <div class="stat green"><div class="v">${money(paid)}</div><div class="l">${t("totalPaid")}</div></div>
          <div class="stat amber"><div class="v">${money(owes)}</div><div class="l">${t("stillOwed")}</div></div>
          <div class="stat"><div class="v">${jobs}</div><div class="l">${t("jobsWon")}</div></div>
        </div>
        <div class="row" style="gap:8px;margin-top:12px">
          <button class="btn secondary" style="margin:0" data-act="openchat" data-v="${cid}">💬 ${t("messages")}</button>
          <button class="btn" style="margin:0" data-act="cust-estimate" data-v="${cid}">🎙️ ${t("newEstimateFor")}</button>
        </div>
        <div class="field"><label>${t("sourceLabel")}</label><select class="select" data-change="source" data-v="${cid}">${srcOpts}</select></div>
        <h2>${t("historyTitle")}</h2>
        <div class="row" style="gap:8px;margin-bottom:10px"><input class="input" id="note-input" data-input="note" placeholder="${esc(t("notePh"))}" value="${esc(S.drafts["note-" + cid] || "")}"/><button class="btn-sm green" data-act="addnote" data-v="${cid}">＋ ${t("addNote")}</button></div>
        <div class="card" style="padding:4px 12px">${hist || `<div class="empty small">—</div>`}</div>
      </div>`;
  }

  /* ---------------- "Vista del cliente": the customer's own page, in English ---------------- */
  function viewCustView(v) {
    let body = "", actions = "";
    if (v.kind === "estimate") {
      body = estimateDoc();
      const e = S.est;
      if (e.sent && !e.accepted) actions = `<button class="btn" data-act="do-accept">✓ Approve estimate</button>`;
    } else {
      const inv = S.invoices.find((i) => i.id === v.id);
      if (!inv) return "";
      body = invoiceDoc(inv, false, true);
      if (inv.status !== "paid") actions = `<button class="btn blue" data-act="paycard" data-v="${inv.id}">💳 Pay ${money2(invTotal(inv))}</button>`;
    }
    return `
      <header class="custbar"><button class="cb-back" data-act="back">← ${t("back")}</button><div class="cb-title">👁️ ${t("seeAsCustomer")}</div></header>
      <div class="main customer-page">
        <div class="tiny muted" style="margin-bottom:10px">${t("custViewHint")}</div>
        ${body}
        <div style="margin-top:14px">${actions}</div>
        <div class="secure">Demo · ${esc(BRAND)}</div>
      </div>`;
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
    const modes = `<div class="view-switch" style="margin:0 0 14px"><button data-act="estmode" data-v="voice" class="${e.mode !== "calc" ? "on" : ""}">🎙️ ${t("modeVoice")}</button><button data-act="estmode" data-v="calc" class="${e.mode === "calc" ? "on" : ""}">🧮 ${t("modeCalc")}</button></div>`;
    if (e.mode === "calc") return modes + viewCalc(custOpts);
    return modes + `
      <h1>${t("estimateTitle")}</h1>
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

  const tradeIcon = (info) => `<svg class="trade-icon" viewBox="0 0 24 24" aria-hidden="true">${(info.icon || []).map((d) => `<path d="${d}"/>`).join("")}</svg>`;

  function packFor(trade) { return PACKLIB.PACKS.find((p) => p.trade === trade); }

  function viewCalc(custOpts) {
    const e = S.est;
    if (!e.trade) {
      const tiles = Object.entries(PACKLIB.TRADE_INFO)
        .sort(([a, x], [b, y]) => (a === "other") - (b === "other") || (x[S.lang] || x.es).localeCompare(y[S.lang] || y.es, S.lang)).map(([k, info]) =>
        `<button class="trade" data-act="picktrade" data-v="${k}">${tradeIcon(info)}${esc(info[S.lang] || info.es)}</button>`).join("");
      return `<h1>${t("pickTrade")}</h1><p class="muted small" style="margin-top:4px">${t("trades30")}</p><div class="trades">${tiles}</div>`;
    }
    const info = PACKLIB.TRADE_INFO[e.trade] || { es: e.trade, en: e.trade };
    const pack = packFor(e.trade);
    const head = `<div class="row between"><h1 style="font-size:21px">${tradeIcon(info)} ${esc(info[S.lang] || info.es)}</h1><button class="chip" data-act="picktrade" data-v="">${t("changeTrade")}</button></div>`;
    if (!pack) return head + `<div class="card" style="margin-top:12px">${t("customJob")}</div>`;
    const fields = pack.fields.map((f) => {
      const label = esc(f[S.lang] || f.es);
      const val = e.values[f.id];
      if (f.type === "number") return `<div class="calc-field"><label for="cf-${f.id}">${label}</label><input class="input" id="cf-${f.id}" inputmode="decimal" data-input="calc" data-v="${f.id}" placeholder="${esc(f.placeholder || (f.value != null ? f.value : ""))}" value="${esc(val == null ? "" : val)}"/></div>`;
      if (f.type === "choice") return `<div class="calc-field"><label for="cf-${f.id}">${label}</label><select class="select" id="cf-${f.id}" data-change="calc" data-v="${f.id}">${f.options.map((o) => `<option value="${esc(o.value)}" ${(val != null ? val : f.value) === o.value ? "selected" : ""}>${esc(o[S.lang] || o.es)}</option>`).join("")}</select></div>`;
      return `<label class="check calc-check"><input type="checkbox" id="cf-${f.id}" data-change="calc" data-v="${f.id}" ${(val != null ? val : f.value) ? "checked" : ""}/><span>${label}</span></label>`;
    }).join("");
    return `${head}
      <div class="field"><label>${t("customer")}</label><select class="select" id="est-cust" data-change="estcust">${custOpts}</select></div>
      <div class="card calc-grid" style="margin-top:12px">${fields}</div>
      <div id="calc-result" style="margin-top:12px">${calcResultHtml()}</div>`;
  }

  function calcResult() {
    const pack = packFor(S.est.trade);
    if (!pack) return null;
    try { return PACKLIB.runPack(pack, S.est.values || {}); } catch (err) { return null; }
  }

  function calcResultHtml() {
    const r = calcResult();
    if (!r || !r.lines.length) return `<div class="empty small">${t("calcEmpty")}</div>`;
    const total = r.lines.reduce((s, l) => s + l.quantity * l.unit_price_cents, 0) / 100;
    const rows = r.lines.map((l) => `<div class="line"><div class="grow"><div class="bold small">${esc(svcName(l.key))}</div><div class="tiny muted">${l.quantity} × ${money2(l.unit_price_cents / 100)} · ${esc(l.why[S.lang] || l.why.es)}</div></div><div class="bold">${money2((l.quantity * l.unit_price_cents) / 100)}</div></div>`).join("");
    return `<div class="card"><div class="row between"><div class="bold">${esc(r.summary[S.lang] || r.summary.es)}</div><span class="ai-tag">🧮</span></div>${rows}
      <div class="row between" style="padding-top:10px"><span class="bold">${t("total")}</span><span class="bold" style="font-size:20px">${money2(total)}</span></div></div>
      <div style="margin-top:12px"><button class="btn" data-act="calc-use">✓ ${t("useInEstimate")}</button></div>`;
  }

  function planOf() { return PLANS.find((p) => p.id === S.plan) || PLANS[1]; }

  function estimateDoc() {
    const e = S.est, c = cust(e.cust);
    const total = e.lines.reduce((s, l) => s + l.q * l.p, 0);
    const docRows = e.lines.map((l) => {
      const sv = SERVICES[l.key];
      const label = sv.en + (sv.unitEn ? ` (${l.q} ${sv.unitEn}${l.q > 1 && !sv.unitEn.includes(".") ? "s" : ""} @ ${money(l.p)})` : l.q !== 1 ? ` (${l.q} @ ${money2(l.p)})` : "");
      return `<tr><td>${esc(label)}</td><td class="amt">${money2(l.q * l.p)}</td></tr>`;
    }).join("");
    const perVisit = e.freq !== "once" ? `<p class="fine">Price shown is per visit. ${FREQ[e.freq].en} continues until you ask us to pause or stop.</p>` : "";
    return `<div class="doc">
        <div class="doc-head"><div><div class="biz">${esc(BIZ)}</div><div class="fine">${esc(BIZ_PHONE)}</div></div><div class="right"><div class="kind">Estimate</div><div class="fine">#${e.id}<br>${todayShort()}</div></div></div>
        <p><b>Prepared for:</b> ${esc(c.name)}<br><span class="fine">${esc(c.address)}</span></p>
        <p>${esc(estimateScopeEN(e, c))}</p>
        <table>${docRows}<tr class="total"><td>Total${e.freq !== "once" ? " per visit" : ""}</td><td class="amt">${money2(total)}</td></tr></table>
        ${perVisit}
        ${e.deposit ? `<p class="fine">A deposit of ${money2(e.deposit)} is due before we start. The balance is due when the job is done.</p>` : ""}
        <p class="fine">This estimate is valid for 30 days. Payment is due upon completion. We accept card, bank transfer, cash, check, Zelle and Venmo.</p>
        ${e.accepted ? `<div style="margin-top:12px;font-family:-apple-system,sans-serif"><span class="pill green" style="font-size:14px;padding:8px 14px">✓ Approved by ${esc(c.name)} · ${esc(e.accepted)}</span></div>` : ""}
      </div>`;
  }

  function viewEstimateResult() {
    const e = S.est, c = cust(e.cust);
    const total = e.lines.reduce((s, l) => s + l.q * l.p, 0);
    const lines = e.lines.map((l, i) => {
      const sv = SERVICES[l.key];
      const unit = sv.unitEs ? ` <span class="muted small">× ${l.q} ${S.lang === "es" ? sv.unitEs : sv.unitEn}${l.q > 1 ? "s" : ""}</span>` : l.q !== 1 ? ` <span class="muted small">× ${l.q}</span>` : "";
      return `<div class="line"><div class="grow"><div class="bold">${svcName(l.key)}${unit}</div>${sv.unitEs ? `<div class="tiny muted">${money(l.p)} / ${S.lang === "es" ? sv.unitEs : sv.unitEn}</div>` : ""}</div>
        <input class="price-in" inputmode="decimal" id="price-${i}" data-change="price" data-v="${i}" value="${l.q * l.p}" ${e.sent ? "disabled" : ""}/>
        ${e.sent ? "" : `<button class="del" data-act="delline" data-v="${i}" aria-label="x">✕</button>`}</div>`;
    }).join("");
    return `
      <div class="row between"><h1 style="font-size:21px">${t("estimateFor")} ${esc(c.name.split(" ")[0])}</h1></div>
      <div class="card" style="margin-top:12px">
        <div class="row between"><div class="bold">${t("whatAiUnderstood")}</div><span class="pill green">${FREQ[e.freq][S.lang] || FREQ[e.freq].es}</span></div>
        <div class="tiny muted" style="margin:2px 0 4px">“${esc(e.text)}”</div>
        ${e.trade && PACKLIB.TRADE_INFO[e.trade] ? `<div class="row" style="flex-wrap:wrap;gap:6px;margin:6px 0"><span class="pill blue">${tradeIcon(PACKLIB.TRADE_INFO[e.trade])} ${esc(PACKLIB.TRADE_INFO[e.trade][S.lang] || PACKLIB.TRADE_INFO[e.trade].es)}</span>${(e.notes || []).map((n) => `<span class="pill gray" style="white-space:normal">${esc(n[S.lang] || n.es)}</span>`).join("")}</div>` : ""}
        ${lines}
        <div class="row between" style="padding-top:10px"><span class="bold">${t("total")}</span><span class="bold" style="font-size:20px">${money2(total)}</span></div>
        ${e.sent ? "" : `<div class="tiny muted">${t("tapPrice")}</div>`}
      </div>
      <h2>${t("customerSees")}</h2>
      ${estimateDoc()}
      <button class="btn soft" style="margin-top:10px" data-act="custview-est">👁️ ${t("seeAsCustomer")}</button>
      <div style="margin-top:16px">
        ${e.sent && !e.accepted ? `<button class="btn blue" data-act="est-accept">👆 ${S.lang === "es" ? "Simular: el cliente acepta" : "Simulate: customer approves"}</button>` : ""}
        ${e.sent
          ? `${e.depositInv ? `<button class="btn secondary" data-act="invoice" data-v="${e.depositInv}">💰 ${t("depositDone")}: ${e.depositInv} · ${money(e.deposit)}</button>` : `<button class="btn${e.accepted ? "" : " secondary"}" data-act="deposit-sheet">💰 ${t("askDeposit")}</button>`}<button class="btn secondary" data-act="est-invoice">🧾 ${e.depositInv ? t("finalInvoice") : t("makeInvoice")}</button><button class="btn secondary" data-act="openchat" data-v="${e.cust}">💬 ${t("viewChat")}</button>`
          : `<button class="btn" data-act="est-sendsheet">📲 ${t("sendEstimate")}</button>`}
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
      return `<div class="bubble-wrap ${side}"><div class="bubble">${esc(main)}${sub}</div><div class="meta">${m.ch ? CHANNELS[m.ch].icon + " " : ""}${esc(m.t)}${m.untranslated && !cm ? " · ⚠️" : ""}</div></div>`;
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
      <div class="chips" style="padding:10px 12px 0">${Object.entries(CHANNELS).filter(([k]) => k !== "email").map(([k, ch]) => `<button class="chip ${(c.channel || "sms") === k ? "on" : ""}" data-act="setch" data-v="${k}">${ch.icon} ${ch[S.lang]}</button>`).join("")}<span class="tiny muted" style="align-self:center">${S.lang === "es" ? "Se traduce en los dos sentidos" : "Translated both ways"}</span></div>
      <div class="main flush ${cm ? "customer-mode" : ""} ${cm && c.channel === "whatsapp" ? "wa-mode" : ""}"><div class="chat">${bubbles}${typing}</div></div>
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

  function invoiceDoc(inv, receipt, live) {
    const c = cust(inv.cust);
    const total = invTotal(inv);
    const rows = inv.items.map(([k, q, p]) => {
      const sv = SERVICES[k];
      if (k === "deposit") return `<tr><td>Deposit${inv.estId ? " for estimate #" + esc(inv.estId) : ""}</td><td class="amt">${money2(q * p)}</td></tr>`;
      if (k === "lessdeposit") return `<tr><td>Less deposit paid${inv.depInv ? " (invoice #" + esc(inv.depInv) + ")" : ""}</td><td class="amt">−${money2(Math.abs(q * p))}</td></tr>`;
      const label = sv.en + (sv.unitEn && q > 1 ? ` (${q} ${sv.unitEn}${sv.unitEn.includes(".") ? "" : "s"} @ ${money(p)})` : !sv.unitEn && q !== 1 ? ` (${q} @ ${money2(p)})` : "");
      return `<tr><td>${esc(label)}</td><td class="amt">${money2(q * p)}</td></tr>`;
    }).join("");
    const mEn = { cash: "Cash", check: "Check", zelle: "Zelle", venmo: "Venmo", card: "Card (Visa •••• 4242)" }[inv.method] || "";
    return `<div class="doc">
      ${inv.status === "paid" ? `<div class="stamp">PAID</div>` : ""}
      <div class="doc-head"><div><div class="biz">${esc(BIZ)}</div><div class="fine">${esc(BIZ_PHONE)}</div></div><div class="right"><div class="kind">${receipt ? "Receipt" : inv.kind === "deposit" ? "Deposit" : "Invoice"}</div><div class="fine">#${inv.id}<br>${inv.date}</div></div></div>
      <p><b>Bill to:</b> ${esc(c.name)}<br><span class="fine">${esc(c.address)}</span></p>
      <table>${rows}<tr class="total"><td>${receipt || inv.status === "paid" ? "Amount paid" : inv.depInv ? "Balance due" : "Total due"}</td><td class="amt">${money2(total)}</td></tr></table>
      ${inv.status === "paid" ? `<p class="fine">Paid ${inv.paidAt || inv.date} · ${esc(mEn)}${inv.checkNo ? " #" + esc(inv.checkNo) : ""}</p><p>Thank you for your business!</p>` : `<p class="fine">Due upon receipt. Pay securely by card or bank transfer with the button below. We also accept cash, check, Zelle and Venmo.</p>
      ${live ? "" : `<div style="margin-top:10px;font-family:-apple-system,sans-serif"><span style="display:inline-block;background:#635bff;color:#fff;border-radius:10px;padding:9px 16px;font-weight:700;font-size:14px">Pay ${money2(total)}</span></div>`}`}
    </div>`;
  }

  function viewInvoice(id) {
    const inv = S.invoices.find((i) => i.id === id);
    if (!inv) { S.view = null; return ""; }
    const c = cust(inv.cust);
    const actions = inv.status === "paid"
      ? `<div class="card"><div class="kv"><span>${t("paidWith")}</span><b>${t(inv.method)}${inv.checkNo ? " #" + esc(inv.checkNo) : ""}</b></div>${inv.autopay ? `<div class="tiny muted">🔁 ${t("autopayOn")}</div>` : ""}</div>
         <div style="margin-top:12px"><button class="btn secondary" data-act="receipt" data-v="${inv.id}">🧾 ${t("viewReceipt")}</button></div>`
      : `<div class="card" style="margin-bottom:12px"><div class="bold small">${t("ifCard")}</div>
           <div class="kv"><span>${t("stripeFee")}</span><span>−${money2(cardFees(invTotal(inv)).stripe)}</span></div>
           <div class="kv"><span>${t("cuadrixFee")}</span><span>−${money2(cardFees(invTotal(inv)).ours)}</span></div>
           <div class="kv"><span class="bold" style="color:var(--text)">${t("youGet")}</span><b>${money2(cardFees(invTotal(inv)).net)}</b></div>
           <div class="tiny muted">${S.lang === "es" ? "Efectivo, cheque, Zelle y Venmo: sin comisión." : "Cash, check, Zelle and Venmo: no fee."}</div></div>
         <button class="btn blue" data-act="paycard" data-v="${inv.id}">💳 ${t("customerPaysCard")}</button>
         <button class="btn" data-act="markpaid" data-v="${inv.id}">💵 ${t("markPaid")}</button>
         <button class="btn secondary" data-act="paylink" data-v="${inv.id}">📲 ${t("sendPayLink")}</button>`;
    return `
      <header class="topbar sub"><button class="icon-btn" data-act="back">‹</button><div class="title">${inv.kind === "deposit" ? t("depositDone") : t("invoice")} ${inv.id}<small>${esc(c.name)}</small></div></header>
      <div class="main">
        <div class="en-banner">🇺🇸 ${t("customerSees")}</div>
        ${invoiceDoc(inv)}
        <button class="btn soft" style="margin-top:10px" data-act="custview-inv" data-v="${inv.id}">👁️ ${t("seeAsCustomer")}</button>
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
      else if (j.svc[0] === "visit") btns = `<button class="btn" data-act="cust-estimate" data-v="${c.id}">🎙️ ${t("newEstimateFor")}</button>`;
      else btns = j.invoice ? `<button class="btn" data-act="invoice" data-v="${j.invoice}">🧾 ${t("openInvoice")}</button>` : `<button class="btn" data-act="jobinvoice" data-v="${j.id}">🧾 ${t("createInvoice")}</button>`;
      return `${grab}<div class="row"><div class="avatar" style="background:${c.color}">${initials(c.name)}</div><div class="grow"><h3>${esc(c.name)}</h3><div class="small muted">${j.time} ${j.ampm} · 👷 ${esc(j.crew)}</div></div>${statusPill(j.status)}</div>
        <div class="card" style="margin-top:14px">
          <div class="kv"><span>${t("address")}</span><b class="right">${esc(c.address)}</b></div>
          <div class="kv"><span>${t("service")}</span><b class="right">${j.svc.map((k) => svcName(k)).join(" + ")}</b></div>
          <div class="kv"><span>${t("frequency")}</span><b>${FREQ[j.freq][S.lang] || FREQ[j.freq].es}</b></div>
          ${j.price ? `<div class="kv"><span>${t("price")}</span><b>${money2(j.price)}</b></div>` : ""}
          ${c.autopay ? `<div class="tiny muted" style="margin-top:6px">🔁 ${t("autopayOn")}</div>` : ""}
        </div>
        <div style="margin-top:14px">${btns}<button class="btn secondary" data-act="openchat" data-v="${c.id}">💬 ${t("messages")}</button><button class="btn secondary" data-act="customer" data-v="${c.id}">📇 ${t("historyTitle")}</button></div>`;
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
    if (s.type === "accept") {
      const e = S.est, c = cust(e.cust);
      const total = e.lines.reduce((x, l) => x + l.q * l.p, 0);
      return `${grab}<div class="co-head"><div class="tiny muted" style="font-weight:700;letter-spacing:1px">CUSTOMER'S PHONE · ENGLISH</div>
        <div class="small" style="margin-top:6px">Estimate ${e.id} from ${esc(BIZ)}</div><div class="co-amt">${money2(total)}</div><div class="tiny muted">${esc(c.name)} · ${e.lines.length} item${e.lines.length > 1 ? "s" : ""}</div></div>
        <p class="small" style="text-align:center">By tapping Approve, you accept the work and prices in this estimate.</p>
        <button class="btn" data-act="do-accept">✓ Approve estimate</button>
        <div class="secure">Demo · no signature or payment needed</div>`;
    }
    if (s.type === "accepted") {
      return `${grab}<div class="success"><div class="big">✓</div><h3>${S.lang === "es" ? "¡El cliente aceptó!" : "Customer approved!"}</h3><div class="small muted">${S.lang === "es" ? "Te llega un aviso al instante. Ya puedes agendar el trabajo." : "You get notified instantly. Now you can schedule the job."}</div></div>
        <div style="margin-top:14px"><button class="btn" data-act="closesheet">${t("close")}</button></div>`;
    }
    if (s.type === "deposit") {
      const total = S.est.lines.reduce((x, l) => x + l.q * l.p, 0);
      const amt = Math.round(total * s.pct / 100);
      return `${grab}<h3>💰 ${t("askDeposit")}</h3><div class="small muted">${t("depositHelp")}</div>
        <div class="methods" style="grid-template-columns:1fr 1fr 1fr">${[25, 33, 50].map((p) => `<button class="method ${s.pct === p ? "on" : ""}" data-act="pickpct" data-v="${p}"><span class="mi">${p}%</span>${money(Math.round(total * p / 100))}</button>`).join("")}</div>
        <div class="card" style="margin-top:12px"><div class="kv"><span>${t("total")}</span><b>${money2(total)}</b></div><div class="kv"><span>${t("depositDone")}</span><b>${money2(amt)}</b></div><div class="kv"><span>${S.lang === "es" ? "Al terminar" : "When done"}</span><b>${money2(total - amt)}</b></div></div>
        <div style="margin-top:16px"><button class="btn" data-act="create-deposit">🧾 ${t("createDeposit")} · ${money(amt)}</button></div>`;
    }
    if (s.type === "sendvia") {
      return `${grab}<h3>${t("sendVia")}</h3><div class="small muted">${t("sendViaSub")}</div>
        <div class="methods" style="grid-template-columns:1fr 1fr 1fr">${Object.entries(CHANNELS).map(([k, c]) => `<button class="method ${s.ch === k ? "on" : ""}" data-act="pickch" data-v="${k}"><span class="mi">${c.icon}</span>${c[S.lang]}</button>`).join("")}</div>
        <div style="margin-top:16px"><button class="btn ${s.ch === "whatsapp" ? "wa" : ""}" data-act="est-send">📲 ${t("sendEstimate")} · ${CHANNELS[s.ch][S.lang]}</button></div>`;
    }
    if (s.type === "customers") {
      return `${grab}<h3>${t("customers")}</h3><div class="small muted">${S.lang === "es" ? "Toca para ver su historial" : "Tap to see their history"}</div><div style="margin-top:12px">${S.customers.map((c) =>
        `<button class="item" data-act="customer" data-v="${c.id}"><div class="avatar" style="background:${c.color}">${initials(c.name)}</div><div class="grow"><div class="bold">${esc(c.name)}</div><div class="tiny muted ellipsis">${esc(c.address)}</div></div><span class="pill ${c.channel === "whatsapp" ? "green" : "gray"}">${CHANNELS[c.channel || "sms"].icon} ${CHANNELS[c.channel || "sms"][S.lang]}</span></button>`).join("")}</div>`;
    }
    if (s.type === "plans") {
      return `${grab}<h3>${t("plans")}</h3><div class="small muted">${t("allIncluded")}</div>
        <div style="margin-top:12px">${PLANS.map((p) => `<button class="plan ${S.plan === p.id ? "on" : ""}" data-act="pickplan" data-v="${p.id}">
          <div class="grow"><div class="bold" style="font-size:17px">${p.name}</div><div class="small muted">${p.users[S.lang]}</div>${S.plan === p.id ? `<span class="pill green" style="margin-top:6px">✓ ${t("current")}</span>` : ""}</div>
          <div class="right"><span class="plan-price">$${p.price}</span><span class="small muted">${t("perMonth")}</span></div></button>`).join("")}</div>
        <div class="card" style="margin-top:12px"><div class="small">💳 ${t("cardFeeNote")}</div><div class="small" style="margin-top:8px">🔒 ${t("founder")}</div></div>
        <div class="demo-note">${t("demoNote")}</div>`;
    }
    if (s.type === "settings") {
      return `${grab}<h3>${t("settings")}</h3>
        <div class="card" style="margin-top:12px">
          <div class="kv"><span>${S.lang === "es" ? "Negocio" : "Business"}</span><b>${esc(BIZ)}</b></div>
          <div class="kv"><span>${t("language")}</span><div class="lang-toggle" style="background:var(--brand)"><button data-act="lang" data-v="es" class="${S.lang === "es" ? "on" : ""}">Español</button><button data-act="lang" data-v="en" class="${S.lang === "en" ? "on" : ""}">English</button></div></div>
        </div>
        <button class="item" data-act="plans" style="margin-top:10px"><div class="grow"><div class="bold">${t("plan")}: ${planOf().name}</div><div class="tiny muted">$${planOf().price}${t("perMonth")} · ${t("seePlans")}</div></div><div class="chev">›</div></button>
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
      const f = cardFees(total);
      return `<div class="grab"></div><div class="success"><div class="big">✓</div><h3>${S.lang === "es" ? "¡Pago recibido!" : "Payment received!"}</h3>
        <div class="small muted">${esc(c.name)} · ${money2(total)} · Visa •••• 4242</div></div>
        <div class="card" style="margin-top:12px">
          <div class="kv"><span>${t("total")}</span><b>${money2(total)}</b></div>
          <div class="kv"><span>${t("stripeFee")}</span><span>−${money2(f.stripe)}</span></div>
          <div class="kv"><span>${t("cuadrixFee")}</span><span>−${money2(f.ours)}</span></div>
          <div class="kv"><span class="bold" style="color:var(--text)">${t("youGet")}</span><b style="color:var(--brand)">${money2(f.net)}</b></div>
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
      case "report": sheet = null; openView({ type: "report" }); break;
      case "period": S.reportPeriod = v; save(); render(); break;
      case "customer": sheet = null; openView({ type: "customer", id: v }); break;
      case "cust-estimate":
        S.est = Object.assign(seed().est, { cust: v, mode: S.est.mode });
        sheet = null; go("estimate"); break;
      case "addnote": {
        const input = document.getElementById("note-input");
        const text = (input ? input.value : "").trim();
        if (!text) break;
        (S.notes[v] = S.notes[v] || []).push({ es: text, ts: Date.now() });
        S.drafts["note-" + v] = ""; save(); render(); toast("📝 " + t("noteSaved")); break;
      }
      case "fu-send": {
        const x = findFollow(v);
        if (!x) break;
        const isInv = v.startsWith("invoice"), c = cust(x.cust), first = c.name.split(" ")[0];
        const link = BRAND.toLowerCase() + ".app/" + (isInv ? "i/" : "e/") + x.id.toLowerCase();
        pushMsg(x.cust, isInv
          ? { from: "me", es: `Hola ${first}, le escribe ${BIZ}. Un recordatorio amable de su factura. Puede verla y pagar aquí: ${link} ¡Gracias!`, en: `Hi ${first}, this is ${BIZ}. A friendly reminder about your invoice. You can see it and pay here: ${link} Thank you!` }
          : { from: "me", es: `Hola ${first}, le escribe ${BIZ}. Solo para saber si vio el estimado que le mandamos. ¿Tiene preguntas? Aquí está otra vez: ${link}`, en: `Hi ${first}, this is ${BIZ}. Just checking in on the estimate we sent you. Any questions? Here it is again: ${link}` });
        x.nudgedTs = Date.now(); save(); render();
        toast(CHANNELS[c.channel || "sms"].icon + " " + t("followSent") + " " + first + " · " + CHANNELS[c.channel || "sms"][S.lang]);
        scheduleCustomerReply(x.cust, isInv ? "pay" : "followup");
        break;
      }
      case "fu-done": { const x = findFollow(v); if (x) { x.nudgedTs = Date.now(); save(); render(); } break; }
      case "custview-est": openView({ type: "custview", kind: "estimate" }); break;
      case "custview-inv": openView({ type: "custview", kind: "invoice", id: v }); break;
      case "deposit-sheet": openSheet({ type: "deposit", pct: 50 }); break;
      case "pickpct": sheet.pct = +v; render(); break;
      case "create-deposit": {
        const e = S.est;
        const total = e.lines.reduce((x, l) => x + l.q * l.p, 0);
        const amt = Math.round(total * sheet.pct / 100);
        const inv = createInvoice(e.cust, [["deposit", 1, amt]], { extra: { kind: "deposit", estId: e.id } });
        e.depositInv = inv.id; e.deposit = amt; sheet = null; save();
        openView({ type: "invoice", id: inv.id });
        toast("🧾 " + t("invoiceCreated"));
        break;
      }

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
        if (j.depInv) items.push(["lessdeposit", 1, -j.deposit]);
        const inv = createInvoice(j.cust, items, { extra: j.depInv ? { depInv: j.depInv } : {} });
        j.invoice = inv.id; save();
        sheet = null; openView({ type: "invoice", id: inv.id });
        toast("🧾 " + t("invoiceCreated"));
        break;
      }

      case "mic": toggleMic(); break;
      case "example": S.est.text = EXAMPLES[+v]; save(); render(); break;
      case "generate": if (recognition) recognition.stop(); runEstimate(); break;
      case "delline": S.est.lines.splice(+v, 1); save(); render(); break;
      case "est-reset": S.est = Object.assign(seed().est, { cust: S.est.cust, mode: S.est.mode, trade: S.est.trade }); save(); render(true); break;
      case "est-sendsheet": openSheet({ type: "sendvia", ch: cust(S.est.cust).channel || "whatsapp" }); break;
      case "pickch": sheet.ch = v; render(); break;
      case "est-send": {
        const e = S.est, c = cust(e.cust);
        const ch = (sheet && sheet.ch) || c.channel || "sms";
        c.channel = ch === "email" ? c.channel : ch;
        sheet = null;
        const total = e.lines.reduce((s, l) => s + l.q * l.p, 0);
        e.sent = true;
        S.estimates.unshift({ id: e.id, cust: e.cust, title: { es: (e.notes && e.notes[0] && e.notes[0].es) || svcName(e.lines[0].key, "es"), en: (e.notes && e.notes[0] && e.notes[0].en) || svcName(e.lines[0].key, "en") }, total, sentTs: Date.now(), status: "sent", viewed: false });
        pushMsg(e.cust, {
          from: "me",
          es: `Le mandé el estimado ${e.id} por ${money2(total)}. ¿Tiene alguna pregunta?`,
          en: `Hi ${c.name.split(" ")[0]}, here is your estimate ${e.id} for ${money2(total)}. You can review and approve it here: ${BRAND.toLowerCase()}.app/e/${e.id.toLowerCase()}`,
          ch,
        });
        save(); render();
        toast(CHANNELS[ch].icon + " " + t("estimateSent") + " " + c.name.split(" ")[0] + " · " + CHANNELS[ch][S.lang]);
        scheduleCustomerReply(e.cust, "estimate");
        break;
      }
      case "est-invoice": {
        const e = S.est;
        const items = e.lines.map((l) => [l.key, l.q, l.p]);
        if (e.depositInv) items.push(["lessdeposit", 1, -e.deposit]);
        const inv = createInvoice(e.cust, items, { extra: e.depositInv ? { depInv: e.depositInv, estId: e.id } : { estId: e.id } });
        S.est = Object.assign(seed().est, { cust: e.cust });
        S.tab = "money";
        openView({ type: "invoice", id: inv.id });
        toast("🧾 " + t("invoiceCreated"));
        break;
      }

      case "est-accept": openSheet({ type: "accept", cls: "checkout" }); break;
      case "do-accept": {
        const e = S.est, c = cust(e.cust);
        e.accepted = todayShort() + ", " + nowTime();
        const rec = S.estimates.find((x) => x.id === e.id);
        if (rec) { rec.status = "accepted"; rec.viewed = true; rec.decidedTs = Date.now(); }
        pushMsg(e.cust, { from: "them", en: `I approved estimate ${e.id}. Thank you!`, es: `Aprobé el estimado ${e.id}. ¡Gracias!`, ch: c.channel });
        sheet = { type: "accepted" }; save(); render();
        break;
      }
      case "estmode": S.est.mode = v; save(); render(true); break;
      case "picktrade": S.est.trade = v || null; S.est.values = {}; save(); render(true); break;
      case "calc-use": {
        const r = calcResult();
        if (!r || !r.lines.length) break;
        Object.assign(S.est, {
          lines: r.lines.map((l) => ({ key: l.key, q: l.quantity, p: l.unit_price_cents / 100 })),
          freq: "once", hours: 0, id: "EST-" + S.nextEst++, sent: false, stage: "result", notes: [r.summary],
          text: r.summary[S.lang] || r.summary.es,
        });
        save(); render(true); break;
      }
      case "customers": openSheet({ type: "customers" }); break;
      case "plans": openSheet({ type: "plans" }); break;
      case "pickplan": S.plan = v; save(); render(); break;
      case "setch": { const c = cust(S.view.id); c.channel = v; save(); render(); break; }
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
          ch: c.channel,
        });
        toast(CHANNELS[c.channel || "sms"].icon + " " + t("payLinkSent") + " " + c.name.split(" ")[0] + " · " + CHANNELS[c.channel || "sms"][S.lang]);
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
    else if (k === "note" && S.view) { S.drafts["note-" + S.view.id] = el.value; }
    else if (k === "calc") { S.est.values[el.dataset.v] = el.value; save(); const box = document.getElementById("calc-result"); if (box) box.innerHTML = calcResultHtml(); }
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
    else if (k === "source") { cust(el.dataset.v).source = el.value; save(); }
    else if (k === "calc") {
      S.est.values[el.dataset.v] = el.type === "checkbox" ? el.checked : el.value; save();
      const box = document.getElementById("calc-result"); if (box) box.innerHTML = calcResultHtml();
    }
  });

  $app.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" && ev.target.id === "note-input") { ev.preventDefault(); const b = $app.querySelector('[data-act="addnote"]'); if (b) b.click(); return; }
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

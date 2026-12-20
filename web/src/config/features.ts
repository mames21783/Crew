// Everything Cuadrix includes, for the "What your plan includes" screen.
// "ready" is live today; the rest is on the roadmap (ROADMAP.md). Keep this
// list in step with the roadmap so owners always see what they're paying for.

export type Feature = { emoji: string; es: string; en: string; whyEs: string; whyEn: string; ready: boolean };

const f = (emoji: string, es: string, en: string, whyEs: string, whyEn: string, ready = false): Feature =>
  ({ emoji, es, en, whyEs, whyEn, ready });

export const FEATURE_GROUPS: { es: string; en: string; items: Feature[] }[] = [
  {
    es: "Estimados", en: "Estimates",
    items: [
      f("📝", "Estimados profesionales", "Professional estimates", "Tu cliente los acepta desde su teléfono.", "Your customer accepts from their phone.", true),
      f("🧮", "Calculadora de materiales", "Materials calculator", "29 oficios: de medidas a materiales con tus precios.", "29 trades: from measurements to materials at your prices.", true),
      f("💬", "Enviar por WhatsApp, texto o correo", "Send by WhatsApp, text or email", "Con un toque, desde tu propio teléfono.", "One tap, from your own phone.", true),
      f("🌎", "Tú en español, tu cliente en inglés", "You in Spanish, your customer in English", "Cuadrix escribe el inglés por ti.", "Cuadrix writes the English for you.", true),
      f("💬", "WhatsApp traducido en los dos sentidos", "Two-way translated WhatsApp", "Tu cliente te contesta en inglés y tú lo lees en español. Cuadrix traduce los dos lados.", "Your customer replies in English and you read it in Spanish. Cuadrix translates both ways.", true),
      f("🎙️", "Estimados por voz", "Voice estimates", "Di el trabajo y Cuadrix llena el estimado.", "Say the job and Cuadrix fills in the estimate.", true),
      f("🗣️", "Traductor en la visita al cliente", "Translator at the customer visit", "Entiendes todo lo que pide tu cliente en inglés, y Cuadrix te hace la lista para que no se te olvide nada en el estimado.", "Understand everything your customer asks for, and Cuadrix makes the list so nothing is left out of the estimate.", true),
      f("✍️", "Órdenes de cambio con firma", "Signed change orders", "Trabajo extra aprobado por escrito.", "Extra work approved in writing.", true),
      f("📊", "Revisión de precios", "Price check", "Te avisa antes de enviar si cobras menos que el precio típico o que lo que sueles cobrar.", "Warns you before sending if you charge less than the typical price or what you usually charge.", true),
      f("📍", "Precios de tu zona por código postal", "Local prices by ZIP code", "Compara con lo que se cobra en tu zona.", "Compare with what's charged in your area."),
    ],
  },
  {
    es: "Cobros", en: "Getting paid",
    items: [
      f("🧾", "Facturas", "Invoices", "Del estimado a la factura en un toque.", "From estimate to invoice in one tap.", true),
      f("💳", "Pagos con tarjeta y banco", "Card and bank payments", "El dinero va directo a tu banco. Solo 0.5% de Cuadrix con tarjeta.", "Money goes straight to your bank. Just 0.5% from Cuadrix on cards.", true),
      f("⏰", "Recordatorios automáticos", "Automatic reminders", "Por WhatsApp, en el idioma del cliente: estimados sin respuesta, facturas sin pagar y la cita de mañana.", "On WhatsApp, in the customer's language: unanswered estimates, unpaid invoices and tomorrow's visit.", true),
    ],
  },
  {
    es: "Trabajos y cuadrilla", en: "Jobs and crew",
    items: [
      f("📅", "Agenda de trabajos", "Job schedule", "Tu cuadrilla sabe adónde ir cada día.", "Your crew knows where to go each day.", true),
      f("📸", "Fotos de antes y después", "Before and after photos", "Guardadas en cada cliente.", "Filed on each customer."),
      f("🛒", "Lista de materiales para la tienda", "Shopping list for the store", "Directo de la calculadora: márcala en el pasillo o mándala a la tienda en inglés.", "Straight from the calculator: check it off in the aisle or send it to the store in English.", true),
      f("⏱️", "Reloj de la cuadrilla", "Crew time clock", "Entrada y salida con ubicación. Horas listas para la nómina.", "Clock in and out with location. Hours ready for payroll.", true),
      f("📎", "Gastos y recibos", "Expenses and receipts", "Toma foto del recibo: Cuadrix lee la tienda y el total, y lo pone en el trabajo.", "Snap the receipt: Cuadrix reads the store and total and files it on the job.", true),
      f("💰", "Ganancia por trabajo", "Profit per job", "Precio menos materiales y horas de tu gente: sabes qué trabajos te dejan dinero.", "Price minus materials and crew hours: see which jobs make you money.", true),
    ],
  },
  {
    es: "Tu negocio", en: "Your business",
    items: [
      f("👥", "Clientes con historial", "Customers with full history", "Estimados, facturas, pagos y notas de cada cliente.", "Every customer's estimates, invoices, payments and notes.", true),
      f("📌", "Para hoy", "Today's follow-ups", "Te dice a quién escribir hoy para ganar más trabajos y cobrar.", "Tells you who to message today to win jobs and get paid.", true),
      f("📥", "Trae tus clientes de otra app", "Bring your customers from another app", "De Jobber, Housecall Pro, QuickBooks, Square, tus contactos o Excel.", "From Jobber, Housecall Pro, QuickBooks, Square, your contacts or Excel.", true),
      f("📊", "Reporte de tu negocio", "Business report", "Cuánto cobraste, cuánto te deben y de dónde vienen tus clientes.", "What you collected, what's owed and where customers come from.", true),
      f("⭐", "Pedir reseñas en Google", "Google review requests", "Cuadrix se las pide a tu cliente por WhatsApp al terminar el trabajo.", "Cuadrix asks your customer on WhatsApp when the job is done.", true),
      f("💬", "Contestar reseñas desde la app", "Answer reviews from the app", "Lee tus reseñas en español y contesta en inglés.", "Read your reviews in Spanish and reply in English."),
      f("📋", "Recordatorios de papeles", "Paperwork reminders", "Licencias, seguros y permisos: te avisa por WhatsApp antes de que se venzan. Y los totales para los 1099.", "Licenses, insurance and permits: a WhatsApp warning before they expire. Plus your 1099 totals.", true),
      f("📤", "Exportar a QuickBooks", "QuickBooks export", "Clientes, facturas, pagos y gastos listos para QuickBooks o tu contador.", "Customers, invoices, payments and expenses ready for QuickBooks or your accountant.", true),
    ],
  },
];

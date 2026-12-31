// ============================================================
//  PICTURE LESSONS (/learn): one thing to tap per step, said out loud.
//   * Button names go in {curly} dictionary names, so they always match
//     the button on the screen (lib/lessons.test.ts checks them).
//   * Each step's picture is public/guide/<pic>-<es|en>.webp. They are real
//     screens of a demo business. When a screen here changes, make them
//     again: bash e2e/run-local.sh pictures
// ============================================================

type Words = { es: string; en: string };
export type LessonStep = { pic: string; text: Words };
export type Lesson = {
  icon: string;
  title: Words;
  steps: LessonStep[];
  /** The real screen where they do it. */
  go: string;
};

export const LESSONS = {
  customer: {
    icon: "👤",
    title: { es: "Agrega un cliente", en: "Add a customer" },
    go: "/customers/new",
    steps: [
      { pic: "customer-1", text: { es: "Abajo, toca {tabCustomers}.", en: "At the bottom, tap {tabCustomers}." } },
      { pic: "customer-2", text: { es: "Arriba, toca el botón verde con el +.", en: "At the top, tap the green + button." } },
      { pic: "customer-3", text: { es: "Toca {aiTalk} y di el nombre y el teléfono. Para practicar, di los tuyos.", en: "Tap {aiTalk} and say the name and phone number. To practice, say your own." } },
      { pic: "customer-4", text: { es: "Revisa que esté bien y toca {save}.", en: "Check that it's right and tap {save}." } },
    ],
  },
  estimate: {
    icon: "🎙️",
    title: { es: "Haz un estimado hablando", en: "Make an estimate by talking" },
    go: "/estimates/new",
    steps: [
      { pic: "estimate-1", text: { es: "En Inicio, toca el botón verde {newEstimate}.", en: "On Home, tap the green {newEstimate} button." } },
      { pic: "estimate-2", text: { es: "Escoge el cliente. Para practicar, escógete a ti.", en: "Choose the customer. To practice, choose yourself." } },
      { pic: "estimate-3", text: { es: "Toca {aiTalk} y cuenta el trabajo: qué es, las medidas y tu precio.", en: "Tap {aiTalk} and describe the job: what it is, the sizes and your price." } },
      { pic: "estimate-4", text: { es: "Toca {aiBuild}. Cuadrix escribe las líneas por ti.", en: "Tap {aiBuild}. Cuadrix writes the lines for you." } },
      { pic: "estimate-5", text: { es: "Revisa los precios y toca {save}. Todavía no se manda a nadie.", en: "Check the prices and tap {save}. It isn't sent to anyone yet." } },
    ],
  },
  send: {
    icon: "📲",
    title: { es: "Manda el estimado", en: "Send the estimate" },
    go: "/estimates",
    steps: [
      { pic: "send-1", text: { es: "En {tabEstimate}, toca el estimado que hiciste.", en: "In {tabEstimate}, tap the estimate you made." } },
      { pic: "send-2", text: { es: "Toca el botón verde de WhatsApp. También puedes mandarlo por mensaje o por correo. Si el cliente eres tú, te llega a ti.", en: "Tap the green WhatsApp button. You can also send it by text or email. If you are the customer, it comes to you." } },
      { pic: "send-3", text: { es: "Así lo ve el cliente en su teléfono, en su idioma. Ahí lo acepta y lo firma.", en: "This is what the customer sees on their phone, in their language. They accept and sign it there." } },
    ],
  },
  change: {
    icon: "✍️",
    title: { es: "Cambios al trabajo, con firma", en: "Get extra work approved" },
    go: "/estimates",
    steps: [
      { pic: "change-1", text: { es: "Si el trabajo cambia después de que el cliente aceptó, abre el estimado y toca {docChangeOrderNew}.", en: "If the job changes after the customer accepted, open the estimate and tap {docChangeOrderNew}." } },
      { pic: "change-2", text: { es: "Di o escribe qué cambia y cuánto cuesta. Luego toca {docCreate}.", en: "Say or type what changes and what it costs. Then tap {docCreate}." } },
      { pic: "change-3", text: { es: "Mándalo al cliente con el botón verde de WhatsApp. Lo firma en su teléfono.", en: "Send it to the customer with the green WhatsApp button. They sign it on their phone." } },
    ],
  },
  contract: {
    icon: "📄",
    title: { es: "Haz un contrato para firmar", en: "Make a contract to sign" },
    go: "/customers",
    steps: [
      { pic: "contract-1", text: { es: "Abre el cliente y toca {docAgreementNew}.", en: "Open the customer and tap {docAgreementNew}." } },
      { pic: "contract-2", text: { es: "Llena las partes que están entre [corchetes] y toca {docCreate}. Luego mándalo al cliente.", en: "Fill in the parts in [brackets] and tap {docCreate}. Then send it to the customer." } },
    ],
  },
  photos: {
    icon: "📷",
    title: { es: "Guarda fotos del trabajo", en: "Save photos of the job" },
    go: "/estimates",
    steps: [
      { pic: "photos-1", text: { es: "Abre el estimado y baja hasta {photosTitle}. Toca {photoTake}.", en: "Open the estimate and go down to {photosTitle}. Tap {photoTake}." } },
      { pic: "photos-2", text: { es: "Para fotos de antes y después, abre el trabajo en {tabSchedule} y baja hasta {jobPhotosTitle}.", en: "For before and after photos, open the job in {tabSchedule} and go down to {jobPhotosTitle}." } },
    ],
  },
  paid: {
    icon: "💵",
    title: { es: "Cobra el trabajo", en: "Get paid for the job" },
    go: "/estimates",
    steps: [
      { pic: "paid-1", text: { es: "Cuando el cliente acepte, abre el estimado y toca {createInvoice}.", en: "When the customer accepts, open the estimate and tap {createInvoice}." } },
      { pic: "paid-2", text: { es: "Toca el botón verde de WhatsApp para mandar la factura.", en: "Tap the green WhatsApp button to send the invoice." } },
      { pic: "paid-3", text: { es: "Si te pagan en efectivo, cheque o Zelle, toca {markPaidTitle} y anótalo.", en: "If they pay with cash, a check or Zelle, tap {markPaidTitle} and write it down." } },
    ],
  },
  cards: {
    icon: "💳",
    title: { es: "Recibe pagos con tarjeta", en: "Take card payments" },
    go: "/money",
    steps: [
      { pic: "cards-1", text: { es: "Abajo, toca {tabMoney}.", en: "At the bottom, tap {tabMoney}." } },
      { pic: "cards-2", text: { es: "Toca {connectButton} y llena el formulario de Stripe, la compañía de pagos. Son unos 10 minutos, una sola vez.", en: "Tap {connectButton} and fill in the form from Stripe, the payment company. It takes about 10 minutes, once." } },
    ],
  },
  receipt: {
    icon: "🧾",
    title: { es: "Guarda un recibo", en: "Save a receipt" },
    go: "/expenses",
    steps: [
      { pic: "receipt-1", text: { es: "En {tabMoney}, toca {expensesLink}.", en: "In {tabMoney}, tap {expensesLink}." } },
      { pic: "receipt-2", text: { es: "Arriba, toca {expenseNew}.", en: "At the top, tap {expenseNew}." } },
      { pic: "receipt-3", text: { es: "Toca {receiptSnap}. Cuadrix lee la tienda y el total. Revísalo y guárdalo.", en: "Tap {receiptSnap}. Cuadrix reads the store and the total. Check it and save it." } },
    ],
  },
  schedule: {
    icon: "📅",
    title: { es: "Agenda un trabajo", en: "Schedule a job" },
    go: "/schedule",
    steps: [
      { pic: "schedule-1", text: { es: "Abajo, toca {tabSchedule}.", en: "At the bottom, tap {tabSchedule}." } },
      { pic: "schedule-2", text: { es: "Toca {jobNew}. Si el trabajo viene de un estimado, primero se cobra y luego se agenda desde ahí.", en: "Tap {jobNew}. If the job comes from an estimate, it's paid first and then scheduled from there." } },
      { pic: "schedule-3", text: { es: "Escoge el día, la hora y quién va. Luego toca {save}.", en: "Choose the day, the time and who is going. Then tap {save}." } },
      { pic: "schedule-4", text: { es: "Abre el trabajo y toca {jobNotifyCrew} para avisarle a tu gente por WhatsApp.", en: "Open the job and tap {jobNotifyCrew} to tell your crew on WhatsApp." } },
    ],
  },
  crew: {
    icon: "👷",
    title: { es: "Agrega a tu equipo", en: "Add your crew" },
    go: "/team",
    steps: [
      { pic: "crew-1", text: { es: "En {tabSchedule}, arriba, toca {crewTabTeam}.", en: "In {tabSchedule}, at the top, tap {crewTabTeam}." } },
      { pic: "crew-2", text: { es: "Llena el nombre y el teléfono, y toca {teamAddButton}.", en: "Fill in the name and phone number, and tap {teamAddButton}." } },
      { pic: "crew-3", text: { es: "Toca {crewInvite} y mándale el enlace. Solo ve sus trabajos, nunca tus precios.", en: "Tap {crewInvite} and send them the link. They see only their jobs, never your prices." } },
    ],
  },
  hours: {
    icon: "⏱️",
    title: { es: "Revisa las horas de tu equipo", en: "Check your crew's hours" },
    go: "/hours",
    steps: [
      { pic: "hours-1", text: { es: "En {tabSchedule}, arriba, toca {hoursTitle}. Ahí ves las horas de la semana y cuánto le toca a cada uno.", en: "In {tabSchedule}, at the top, tap {hoursTitle}. You see the week's hours and what each person earned." } },
      { pic: "hours-2", text: { es: "Si alguien olvidó marcar, baja hasta {hoursAddShift}. Escoge el día y las horas, y toca {save}.", en: "If someone forgot to clock in, go down to {hoursAddShift}. Choose the day and the times, and tap {save}." } },
      { pic: "hours-3", text: { es: "Para pagarle a tu gente, toca {hoursExport}.", en: "To do your payroll, tap {hoursExport}." } },
    ],
  },
  messages: {
    icon: "💬",
    title: { es: "Habla con un cliente en inglés", en: "Talk with a customer in another language" },
    go: "/messages",
    steps: [
      { pic: "messages-1", text: { es: "Abajo, toca {tabMessages} y escoge el cliente.", en: "At the bottom, tap {tabMessages} and choose the customer." } },
      { pic: "messages-2", text: { es: "Toca {chatTalk} y habla en español. Al cliente le llega en inglés.", en: "Tap {chatTalk} and speak in English. The customer gets it in their language." } },
      { pic: "messages-3", text: { es: "Lo que te contestan llega en español. Toca {chatHearEs} para oírlo.", en: "Their answers come to you in English. Tap {chatHearEn} to hear them." } },
    ],
  },
  translator: {
    icon: "🗣️",
    title: { es: "Usa el traductor en persona", en: "Use the translator in person" },
    go: "/translator",
    steps: [
      { pic: "translator-1", text: { es: "En {tabHome}, toca {convTitle}.", en: "On {tabHome}, tap {convTitle}." } },
      { pic: "translator-2", text: { es: "Toca {convStart} y pon el teléfono entre los dos. Cada uno habla en su idioma y Cuadrix lo dice en el otro.", en: "Tap {convStart} and put the phone between you. Each person speaks their own language, and Cuadrix says it in the other one." } },
    ],
  },
  call: {
    icon: "📞",
    title: { es: "Llama con traductor", en: "Make a translated call" },
    go: "/customers",
    steps: [
      { pic: "call-1", text: { es: "Abre el cliente y toca {callOpen}.", en: "Open the customer and tap {callOpen}." } },
      { pic: "call-2", text: { es: "Toca {call1Button}. Tu teléfono suena: contesta y marca 1. Cuadrix llama al cliente.", en: "Tap {call1Button}. Your phone rings: answer and press 1. Cuadrix then calls the customer." } },
    ],
  },
  brand: {
    icon: "🏠",
    title: { es: "Pon tu nombre y tu logo", en: "Add your business name and logo" },
    go: "/settings",
    steps: [
      { pic: "brand-1", text: { es: "Toca {settings}, arriba, y abre {yourBusiness}.", en: "Tap {settings}, at the top, and open {yourBusiness}." } },
      { pic: "brand-2", text: { es: "Revisa el nombre y el teléfono de tu negocio, y toca {save}.", en: "Check your business name and phone number, and tap {save}." } },
      { pic: "brand-3", text: { es: "Más abajo, en {logoTitle}, escoge una foto de tu logo. Tus clientes lo ven en estimados y facturas.", en: "Lower down, in {logoTitle}, choose a picture of your logo. Customers see it on estimates and invoices." } },
    ],
  },
  prices: {
    icon: "🧮",
    title: { es: "Pon tus precios", en: "Set your prices" },
    go: "/settings/prices",
    steps: [
      { pic: "prices-1", text: { es: "En {settings}, abre {yourBusiness} y toca {pricesLink}.", en: "In {settings}, open {yourBusiness} and tap {pricesLink}." } },
      { pic: "prices-2", text: { es: "Cambia los precios a lo que tú pagas y cobras, y toca {save}. Los estimados nuevos los usan.", en: "Change the prices to what you pay and charge, and tap {save}. New estimates use them." } },
    ],
  },
  reminders: {
    icon: "⏰",
    title: { es: "Recordatorios y reseñas automáticos", en: "Automatic reminders and reviews" },
    go: "/settings/reminders",
    steps: [
      { pic: "reminders-1", text: { es: "En {settings}, abre {setCustomers} y toca {remindTitle}.", en: "In {settings}, open {setCustomers} and tap {remindTitle}." } },
      { pic: "reminders-2", text: { es: "Marca lo que quieres que Cuadrix mande por ti: estimados sin respuesta, facturas sin pagar, visitas y reseñas.", en: "Check what you want Cuadrix to send for you: unanswered estimates, unpaid invoices, visits and reviews." } },
      { pic: "reminders-3", text: { es: "Toca {save}. Salen cada mañana, en el idioma del cliente.", en: "Tap {save}. They go out every morning, in the customer's language." } },
    ],
  },
  report: {
    icon: "📊",
    title: { es: "Mira cuánto ganaste", en: "See how much you made" },
    go: "/report",
    steps: [
      { pic: "report-1", text: { es: "En {tabMoney}, toca {reportLink}.", en: "In {tabMoney}, tap {reportLink}." } },
      { pic: "report-2", text: { es: "Arriba, escoge el tiempo. Abajo ves lo que cobraste, lo que te deben y de dónde vienen tus clientes.", en: "At the top, choose the dates. Below, you see what you collected, what you are owed and where customers come from." } },
    ],
  },
  papers: {
    icon: "📋",
    title: { es: "Que no se te venza un papel", en: "Never miss a renewal date" },
    go: "/papers",
    steps: [
      { pic: "papers-1", text: { es: "En {settings}, abre {setTeam} y toca {papersLink}.", en: "In {settings}, open {setTeam} and tap {papersLink}." } },
      { pic: "papers-2", text: { es: "Toca {paperAddShort} y pon tu licencia, seguro o permiso con su fecha. Cuadrix te avisa antes de que se venza.", en: "Tap {paperAddShort} and put in your license, insurance or permit with its date. Cuadrix warns you before it expires." } },
    ],
  },
} as const satisfies Record<string, Lesson>;

export type LessonKey = keyof typeof LESSONS;
export const LESSON_KEYS = Object.keys(LESSONS) as LessonKey[];
export const isLesson = (key: string): key is LessonKey => Object.hasOwn(LESSONS, key);

/** The Help list, in groups so a lesson is easy to find. Every lesson is in exactly one (tested). */
export const LESSON_GROUPS: { title: Words; keys: LessonKey[] }[] = [
  { title: { es: "Clientes y estimados", en: "Customers and estimates" }, keys: ["customer", "estimate", "send", "change", "contract", "photos"] },
  { title: { es: "Hablar con clientes", en: "Talking with customers" }, keys: ["messages", "translator", "call"] },
  { title: { es: "Dinero", en: "Money" }, keys: ["paid", "cards", "receipt", "report"] },
  { title: { es: "Trabajos y equipo", en: "Jobs and crew" }, keys: ["schedule", "crew", "hours"] },
  { title: { es: "Tu negocio", en: "Your business" }, keys: ["brand", "prices", "reminders", "papers"] },
];

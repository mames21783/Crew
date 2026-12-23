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
} as const satisfies Record<string, Lesson>;

export type LessonKey = keyof typeof LESSONS;
export const LESSON_KEYS = Object.keys(LESSONS) as LessonKey[];
export const isLesson = (key: string): key is LessonKey => Object.hasOwn(LESSONS, key);

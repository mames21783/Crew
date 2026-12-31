import type { GuidePhase } from "@/lib/guide";

// ============================================================
//  HANDS-ON FIRST STEPS: the pointer on the real screen, shown and said out loud.
//  Button names go in {curly} dictionary names, so they always match the button.
// ============================================================
type Pointer = {
  es: string;
  en: string;
  /** Shown but not said: the microphone is open, or the screen is already talking. */
  quiet?: boolean;
};

export const GUIDE: Record<GuidePhase, Pointer> = {
  customerTalk: { es: "Toca {aiTalk} y di tu nombre y tu teléfono.", en: "Tap {aiTalk} and say your own name and phone number." },
  customerType: { es: "Escribe tu nombre y tu teléfono.", en: "Type your own name and phone number." },
  // By voice, the screen has just read it back and said to tap Save.
  customerSave: { es: "Revisa que esté bien y toca {save}.", en: "Check that it's right, then tap {save}.", quiet: true },
  pickCustomer: { es: "Escoge el cliente. Para practicar, escógete a ti.", en: "Choose the customer. To practice, choose yourself." },
  jobTalk: { es: "Toca {aiTalk} y cuenta un trabajo que ya hiciste: qué era, las medidas y tu precio.", en: "Tap {aiTalk} and describe a job you already did: what it was, the sizes and your price." },
  jobType: { es: "Escribe un trabajo que ya hiciste: qué era, las medidas y tu precio.", en: "Write a job you already did: what it was, the sizes and your price." },
  build: { es: "Toca {aiBuild}. Yo escribo las líneas por ti.", en: "Tap {aiBuild}. I write the lines for you." },
  question: { es: "Me falta un dato. Toca {aiAnswer} y dilo, o toca {aiSkip}.", en: "I need one thing. Tap {aiAnswer} and say it, or tap {aiSkip}.", quiet: true },
  price: { es: "Pon tu precio en la línea marcada.", en: "Put your price on the marked line." },
  estimateSave: { es: "Revisa el precio y toca {save}. Todavía no se manda a nadie.", en: "Check the price, then tap {save}. It isn't sent to anyone yet." },
  send: { es: "Ahora mándatelo a ti. Así ves lo que recibe tu cliente.", en: "Now send it to yourself, and see what your customer gets." },
  business: { es: "Revisa tu nombre y tu teléfono. Si tienes logo, ponlo más abajo. Luego toca {save}.", en: "Check your name and phone. If you have a logo, add it further down. Then tap {save}." },
  bill: { es: "Ya aceptó. Ahora pide el depósito: toca {createDeposit}.", en: "They accepted. Now ask for the deposit: tap {createDeposit}." },
  invoiceSee: { es: "Esta es la factura. Mira cómo la ve y la paga tu cliente.", en: "This is the invoice. See how your customer gets it and pays." },
  pay: { es: "Si te pagan en efectivo, cheque o Zelle, lo anotas aquí. Para practicar, toca {markPaid}.", en: "When they pay with cash, a check or Zelle, you write it down here. To practice, tap {markPaid}." },
  crewName: { es: "Escribe el nombre de alguien que trabaja contigo. Para practicar, pon el tuyo.", en: "Write the name of someone who works with you. To practice, use your own." },
  crewAdd: { es: "El teléfono y el pago son opcionales. Toca {teamAddButton}.", en: "Phone and pay are optional. Tap {teamAddButton}." },
  jobTitle: { es: "Escribe qué trabajo es.", en: "Write what the job is." },
  jobDay: { es: "Escoge el día.", en: "Choose the day." },
  jobSave: { es: "Revisa la hora, escoge quién va y toca {save}.", en: "Check the time, choose who goes, and tap {save}." },
  listening: { es: "Te escucho. Cuando termines, toca el botón otra vez.", en: "I'm listening. When you finish, tap the button again.", quiet: true },
  wait: { es: "Un momento…", en: "One moment…", quiet: true },
};

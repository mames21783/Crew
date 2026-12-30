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
  send: { es: "Lo último: mándatelo a ti. Así ves lo que recibe tu cliente.", en: "Last one: send it to yourself, and see what your customer gets." },
  listening: { es: "Te escucho. Cuando termines, toca el botón otra vez.", en: "I'm listening. When you finish, tap the button again.", quiet: true },
  wait: { es: "Un momento…", en: "One moment…", quiet: true },
};

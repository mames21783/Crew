// Which version of a chat message to show, and to read out loud, for the language the app is in.
// The app language (ES | EN at the top) can differ from the language the business signed up
// with, which is the one incoming messages get translated into.

type Lang = "es" | "en";

export type ChatWords = { body: string; body_lang: string; translation: string; translation_lang: string };

/**
 * A customer's message in the app's language, with the other version underneath.
 * `lang` is the language of `main`: what "Hear it" says and what its label must promise.
 * It's only different from the app's language when there's no version in that language.
 * `translated`: `main` is our translation, so `other` is what the customer really wrote.
 */
export function incomingView(m: ChatWords, appLang: Lang): { main: string; other: string; lang: Lang; translated: boolean } {
  const asLang = (l: string): Lang => (l === "es" || l === "en" ? l : appLang);
  const original = { main: m.body, other: m.translation, lang: asLang(m.body_lang), translated: false };
  if (!m.translation || m.body_lang === appLang) return original;
  return { main: m.translation, other: m.body, lang: asLang(m.translation_lang), translated: true };
}

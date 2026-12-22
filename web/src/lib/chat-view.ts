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

/** What the owner's own copy of a sent estimate or invoice says. */
export const docLine = {
  es: { estimate: (n: number | string) => `📝 Le mandaste el presupuesto #${n}`, invoice: (n: number | string) => `🧾 Le mandaste la factura #${n}` },
  en: { estimate: (n: number | string) => `📝 You sent estimate #${n}`, invoice: (n: number | string) => `🧾 You sent invoice #${n}` },
};

/**
 * What the owner sent, in the app's language, with the other version underneath.
 * `translated`: `main` is what the customer got, so `other` is what the owner typed.
 * Only what the owner sees; the customer's message was sent before and never changes.
 */
export function sentView(m: ChatWords & { kind: string }, appLang: Lang): { main: string; other: string; translated: boolean } {
  if (m.kind === "estimate" || m.kind === "invoice") {
    // body is the customer's text; translation is the owner's line, saved in one language with the number in it.
    const number = /#(\d+)/.exec(m.translation)?.[1];
    const line = number ? docLine[appLang][m.kind](number) : m.translation;
    return { main: line || m.body, other: line ? m.body : "", translated: false };
  }
  if (m.translation && m.translation_lang === appLang && m.body_lang !== appLang) return { main: m.translation, other: m.body, translated: true };
  return { main: m.body, other: m.translation, translated: false };
}

/** The line under a customer's name in the list: the last message, in the app's language. */
export function previewLine(m: ChatWords & { kind: string; direction: string }, appLang: Lang): string {
  return (m.direction === "out" ? sentView(m, appLang) : incomingView(m, appLang)).main;
}

/**
 * A customer's message with no version in the app's language: they wrote in the language the
 * business signed up with, so it was never translated, and the app is now in the other one.
 */
export function needsAppLanguage(m: ChatWords & { kind: string; direction: string }, appLang: Lang): boolean {
  return m.direction === "in" && (m.kind === "text" || m.kind === "media") && !!m.body && !m.translation
    && (m.body_lang === "es" || m.body_lang === "en") && m.body_lang !== appLang;
}

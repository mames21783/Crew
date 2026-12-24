// Owners who call the Cuadrix number leave a message, and an answer goes back in writing.
// What the voice says and what the answer says, with no database or network.
import { gatherTag, HANGUP, LANG_KEYS, lupeTag, offerOther, twiml, UNKNOWN_CALLER, xml, type CallLang } from "./call-rules.ts";
import type { HelpResult } from "./help-rules.ts";

/** Longest message, in seconds. */
export const MAX_MESSAGE_SECONDS = 180;
/** Messages from one number in a day. A real owner never gets near it. */
export const PHONE_MESSAGE_DAILY_LIMIT = 10;
/** The key for Cuadrix's own help when the caller is also some business's customer. */
export const HELP_KEY = "9";

export const messageWords = {
  // Automatic, what happens to the recording, and how the answer comes: all said before the tone.
  greeting: {
    es: "Hola, gracias por llamar a Cuadrix. Soy Lupe, el ayudante automático. Después del tono, dime qué necesitas. Si algo no funciona, di qué tocaste y qué esperabas ver. Grabamos tu mensaje para escribirlo, y luego borramos la grabación. Te contestamos por WhatsApp, mensaje de texto o correo. Cuando termines, cuelga.",
    en: "Hi, thanks for calling Cuadrix. I'm Lupe, the automatic helper. After the tone, tell me what you need. If something isn't working, say what you tapped and what you expected to see. We record your message to write it down, and then delete the recording. We'll answer by WhatsApp, text or email. When you're done, just hang up.",
  },
  hidden: { es: "Tu número está oculto. En tu mensaje, di también tu número de teléfono para poder contestarte.", en: "Your number is hidden. In your message, please also say your phone number so we can answer you." },
  thanks: { es: "Gracias. Ya recibimos tu mensaje. Adiós.", en: "Thanks. We got your message. Goodbye." },
  silence: { es: "No oímos nada. Llama otra vez, o abre Ayuda en Cuadrix. Adiós.", en: "We didn't hear anything. Please call again, or open Help in Cuadrix. Goodbye." },
  tooMany: { es: "Ya recibimos tus mensajes de hoy. También puedes abrir Ayuda en Cuadrix. Adiós.", en: "We have your messages from today. You can also open Help in Cuadrix. Goodbye." },
  menu: { es: `Para ayuda con Cuadrix, marca ${HELP_KEY}.`, en: `For help with Cuadrix, press ${HELP_KEY}.` },
} as const;

/**
 * Asks for the message and records it. Silence, or a caller who hangs up without a word, saves
 * nothing. With `switchTo`, a key pressed before the tone goes there, to change the language.
 */
export function recordMessage(lang: CallLang, action: string, hidden = false, switchTo = ""): string {
  const words = (hidden ? lupeTag(lang, messageWords.hidden[lang]) : "") + lupeTag(lang, messageWords.greeting[lang]);
  return twiml(
    switchTo ? `<Gather numDigits="1" timeout="1" method="POST" action="${xml(switchTo)}">${offerOther(lang, lupeTag)}${words}</Gather>` : words,
    `<Record action="${xml(action)}" method="POST" maxLength="${MAX_MESSAGE_SECONDS}" timeout="6" finishOnKey="#" playBeep="true"/>`,
    lupeTag(lang, messageWords.silence[lang]), HANGUP,
  );
}

/** A number Cuadrix doesn't know: a key first, so automatic callers never leave a message. */
export function unknownMenu(action: string): string {
  return twiml(
    gatherTag(action, lupeTag("en", `Hi, this is Cuadrix. If you use Cuadrix and need help, press ${LANG_KEYS.en}.`) + lupeTag("es", `Si usas Cuadrix y necesitas ayuda, marca ${LANG_KEYS.es}.`)),
    lupeTag("en", UNKNOWN_CALLER.en), lupeTag("es", UNKNOWN_CALLER.es), HANGUP,
  );
}

export const isRecordingSid = (v: unknown): v is string => typeof v === "string" && /^RE\w{6,60}$/.test(v);

/**
 * The written answer. The steps when Lupe knows them; otherwise that it arrived and what
 * happens next. Never a time, and never "fixed" before it is.
 */
export function messageReply(result: HelpResult, lang: CallLang): string {
  const es = lang === "es";
  if (result.outcome === "answer") return result.answer;
  const bug = es
    ? "Recibimos tu mensaje y estamos revisando qué pasó. Te avisamos cuando esté arreglado."
    : "We got your message and we're looking into what happened. We'll let you know when it's fixed.";
  if (result.outcome === "ask") return `${bug} ${es ? "Una pregunta para encontrarlo más rápido:" : "One question, to find it faster:"} ${result.answer} ${es ? "Contéstala en Ayuda." : "Please answer it in Help."}`;
  if (result.reason === "bug") return bug;
  return es
    ? "Recibimos tu mensaje. Una persona de Cuadrix te va a llamar."
    : "We got your message. A person from Cuadrix will call you back.";
}

/** Who still has to act: nobody (answered), Michael to look into it, or Michael to call. */
export const needsCall = (result: HelpResult) => result.outcome === "person" && result.reason !== "bug";

/** What an owner is told when a problem they reported is marked done and Michael wrote nothing. */
export const FIXED = {
  es: "Ya quedó arreglado el problema que nos contaste. Gracias por avisarnos.",
  en: "The problem you told us about is fixed. Thank you for letting us know.",
} as const;

/** One text message: the answer cut to fit, and the link always whole. */
export function smsReply(text: string, link: string, lang: CallLang): string {
  const end = `\n${lang === "es" ? "Míralo aquí o dinos si todavía necesitas ayuda:" : "See it here, or tell us if you still need help:"} ${link}`;
  const room = 600 - end.length - "Cuadrix: ".length;
  return `Cuadrix: ${text.length > room ? `${text.slice(0, room - 1).trimEnd()}…` : text}${end}`;
}

/** When the owner hears from us: a new written answer, or a problem that is now done. */
export function ownerNews(v: { status: string; oldStatus: string; reply: string; oldReply: string; kind: string }): "reply" | "fixed" | null {
  if (v.reply && v.reply !== v.oldReply) return "reply";
  if (v.status === "fixed" && v.oldStatus !== "fixed" && v.kind === "problem") return "fixed";
  return null;
}

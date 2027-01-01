// The rules of translated phone calls, with no database or network, so they
// can be tested. Placing the calls is in calls.ts; the live translation is in call-relay.ts.
//
// How a call works: Cuadrix makes two calls, one to the owner's own cell and one
// to the customer. Twilio ConversationRelay turns what each side says into text,
// Claude translates it, and Twilio says it out loud to the other side.
import { createHmac, timingSafeEqual } from "node:crypto";
import { normalizePhone } from "./phone.ts";
import { sayName } from "./speakable.ts";

export type Side = "owner" | "customer";
export type CallLang = "es" | "en";
export const otherSide = (side: Side): Side => (side === "owner" ? "customer" : "owner");

/** Longest call. The server connection renews every 5 minutes and Twilio allows 5 renewals. */
export const MAX_CALL_SECONDS = 25 * 60;
/** How long the owner's or the customer's phone rings. */
export const RING_SECONDS = 25;

// +1 numbers outside the US and Canada (and 900 numbers) cost a lot to call.
const COSTLY_AREAS = new Set([
  "242", "246", "264", "268", "284", "345", "441", "473", "649", "658", "664", "721", "758", "767",
  "784", "809", "829", "849", "868", "869", "876", "900", "976",
]);

/** "+19145550142" when Cuadrix can call this number (US and Canada), or null. */
export function callablePhone(raw: string | null | undefined): string | null {
  const phone = normalizePhone(String(raw ?? ""));
  if (!phone || !/^\+1[2-9]\d{2}[2-9]\d{6}$/.test(phone)) return null;
  return COSTLY_AREAS.has(phone.slice(2, 5)) ? null : phone;
}

// ----------------------------------------------------------------------------
// Cost (Twilio US list prices, Dec 2026). Twilio rounds each part up to the minute.
// ----------------------------------------------------------------------------

export const CALL_OUT_PER_MINUTE = 0.014;
export const CALL_IN_PER_MINUTE = 0.0085;
export const CALL_RELAY_PER_MINUTE = 0.07;

/** What one call cost Cuadrix with Twilio, in micros. Claude's part is logged with each sentence. */
export function callCostMicros(call: { ownerSeconds: number; customerSeconds: number; direction: "in" | "out"; translated: boolean }): number {
  const minutes = (s: number) => Math.ceil(Math.max(0, s) / 60);
  const relay = call.translated ? CALL_RELAY_PER_MINUTE : 0;
  const owner = minutes(call.ownerSeconds) * (CALL_OUT_PER_MINUTE + relay);
  const customer = minutes(call.customerSeconds) * ((call.direction === "in" ? CALL_IN_PER_MINUTE : CALL_OUT_PER_MINUTE) + relay);
  return Math.round((owner + customer) * 1_000_000);
}

// ----------------------------------------------------------------------------
// The live connection's pass: proves it belongs to this side of this call.
// ----------------------------------------------------------------------------

export function relayToken(secret: string, callId: string, side: Side): string {
  return createHmac("sha256", secret).update(`call-relay:${callId}:${side}`).digest("hex");
}

export function validRelayToken(secret: string, callId: string, side: Side, token: string): boolean {
  if (!secret) return false;
  const expected = Buffer.from(relayToken(secret, callId, side));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

// ----------------------------------------------------------------------------
// Whole sentences out of a translation that is still being written.
// ----------------------------------------------------------------------------

/**
 * Splits off the finished sentences, so the first one is spoken while the rest is
 * still being translated. A number like "2.5" or "$1,200.50" is never cut.
 */
export function takeSentences(buffer: string): { ready: string[]; rest: string } {
  const ready: string[] = [];
  let rest = buffer;
  for (;;) {
    const m = rest.match(/^([\s\S]*?[^\s.!?][.!?…]+)\s+(?=\S)/);
    // Very short pieces ("Dr.", "No.") wait for what comes next.
    if (!m) break;
    if (m[1].trim().length < 12) {
      const longer = rest.slice(m[0].length).match(/^([\s\S]*?[^\s.!?][.!?…]+)\s+(?=\S)/);
      if (!longer) break;
      ready.push((m[0] + longer[1]).trim());
      rest = rest.slice(m[0].length + longer[0].length);
      continue;
    }
    ready.push(m[1].trim());
    rest = rest.slice(m[0].length);
  }
  return { ready, rest };
}

// ----------------------------------------------------------------------------
// What the computer voice says. "Tú" to the owner, "usted" to the customer.
// ----------------------------------------------------------------------------

type Names = { business: string; customer: string };

export const say = {
  ownerPressOut: { es: (n: Names) => `Cuadrix. Para llamar a ${n.customer} con traductor, marca uno.`, en: (n: Names) => `Cuadrix. To call ${n.customer} with the translator, press one.` },
  ownerPressIn: { es: (n: Names) => `Cuadrix. ${n.customer} te está llamando. Para contestar con traductor, marca uno.`, en: (n: Names) => `Cuadrix. ${n.customer} is calling you. To answer with the translator, press one.` },
  ownerCalling: { es: (n: Names) => `Llamando a ${n.customer}. Ponte el teléfono al oído, sin altavoz. Habla en frases cortas y espera la traducción.`, en: (n: Names) => `Calling ${n.customer}. Hold the phone to your ear, not on speaker. Talk in short sentences and wait for the translation.` },
  ownerConnected: { es: (n: Names) => `Estás con ${n.customer}. Ponte el teléfono al oído, sin altavoz. Habla en frases cortas y espera la traducción.`, en: (n: Names) => `You're with ${n.customer}. Hold the phone to your ear, not on speaker. Talk in short sentences and wait for the translation.` },
  customerAnswered: { es: (n: Names) => `${n.customer} contestó y está oyendo el aviso del traductor. Espera unos veinte segundos y habla.`, en: (n: Names) => `${n.customer} answered and is hearing the translator notice. Wait about twenty seconds, then talk.` },
  // The notice comes first on every call: who is calling, that a computer translates it, and how to say no.
  greetingOut: {
    es: (n: Names) => `Hola, le llama ${n.business} por Cuadrix. Una computadora traduce esta llamada en vivo: convierte en texto lo que decimos y lo dice en el otro idioma. No se graba. Si no está de acuerdo, puede colgar. Después de hablar, espere un momento la traducción. Ya puede hablar.`,
    en: (n: Names) => `Hi, this is ${n.business}, calling through Cuadrix. A computer is translating this call live: it turns what we say into text and says it in the other language. It is not recorded. If that's not okay with you, you can hang up. After you talk, please wait a moment for the translation. Go ahead.`,
  },
  greetingIn: {
    es: (n: Names) => `Gracias por llamar a ${n.business}. Una computadora traduce esta llamada en vivo: convierte en texto lo que decimos y lo dice en el otro idioma. No se graba. Si no está de acuerdo, puede colgar. Espere mientras les llamamos.`,
    en: (n: Names) => `Thanks for calling ${n.business}. A computer translates this call live: it turns what we say into text and says it in the other language. It is not recorded. If that's not okay with you, you can hang up. Please hold while we ring them.`,
  },
  ownerJoined: { es: (n: Names) => `${n.business} ya está en la línea. Puede hablar.`, en: (n: Names) => `${n.business} is on the line. Go ahead.` },
  noAnswer: { es: (n: Names) => `${n.customer} no contestó.`, en: (n: Names) => `${n.customer} didn't answer.` },
  customerLeft: { es: (n: Names) => `${n.customer} colgó. La llamada terminó.`, en: (n: Names) => `${n.customer} hung up. The call has ended.` },
  ownerLeft: { es: () => "La llamada terminó. Adiós.", en: () => "The call has ended. Goodbye." },
  ownerAway: { es: (n: Names) => `${n.business} no puede contestar ahora. Le avisaremos que usted llamó. Adiós.`, en: (n: Names) => `${n.business} can't answer right now. We'll let them know you called. Goodbye.` },
  repeat: { es: () => "No se pudo traducir. Repítelo, por favor.", en: () => "That didn't translate. Please say it again." },
  repeatCustomer: { es: () => "No se pudo traducir. Repítalo, por favor.", en: () => "That didn't translate. Please say it again." },
  failed: { es: () => "La llamada se cortó. Intenta otra vez, por favor.", en: () => "The call was cut off. Please try again." },
  pick: { es: (b: string, i: number) => `Para ${b}, marque ${i}.`, en: (b: string, i: number) => `For ${b}, press ${i}.` },
} as const;

/** A caller Cuadrix doesn't know: said in both languages. */
export const UNKNOWN_CALLER = {
  en: "Hi, this is Cuadrix, an app for home service businesses. We don't have a business to connect you with from this number. Please call the business directly. Goodbye.",
  es: "Hola, esto es Cuadrix, una aplicación para negocios de servicios del hogar. No encontramos un negocio para comunicarle desde este número. Por favor llame directamente al negocio. Adiós.",
};

// ----------------------------------------------------------------------------
// TwiML: the instructions Twilio follows during a call.
// ----------------------------------------------------------------------------

export function xml(text: string): string {
  return text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

export const LOCALE: Record<CallLang, string> = { es: "es-US", en: "en-US" };
const SAY_VOICE: Record<CallLang, string> = { es: "Polly.Lupe-Neural", en: "Polly.Joanna-Neural" };
/** Lupe, Cuadrix's helper, is male. The translator and the businesses' menus keep the voice above. */
const LUPE_SAY_VOICE: Record<CallLang, string> = { es: "Polly.Pedro-Neural", en: "Polly.Matthew-Neural" };

export const twiml = (...parts: string[]) => `<?xml version="1.0" encoding="UTF-8"?><Response>${parts.join("")}</Response>`;
const sayIn = (voices: Record<CallLang, string>) => (lang: CallLang, text: string) => `<Say language="${LOCALE[lang]}" voice="${voices[lang]}">${xml(sayName(text, lang))}</Say>`;
export const sayTag = sayIn(SAY_VOICE);
export const lupeTag = sayIn(LUPE_SAY_VOICE);
export const HANGUP = "<Hangup/>";

/** The same key for each language on every call. Businesses in a menu start after them (FIRST_PICK), and 9 is Cuadrix's help. */
export const LANG_KEYS: Record<CallLang, string> = { en: "1", es: "2" };
export const FIRST_PICK = 3;
export const langOfKey = (key: string | undefined): CallLang | null => (key === LANG_KEYS.en ? "en" : key === LANG_KEYS.es ? "es" : null);
/** The start of every call: the other language, said in that language for whoever doesn't understand this one. */
export function offerOther(lang: CallLang, tag: typeof sayTag = sayTag): string {
  return lang === "es" ? tag("en", `For English, press ${LANG_KEYS.en}.`) : tag("es", `Para español, marca ${LANG_KEYS.es}.`);
}

/** Offers the other language, then goes to `next` with the key, or without one after a moment. */
export function offerThenGo(lang: CallLang, next: string): string {
  return twiml(`<Gather numDigits="1" timeout="2" method="POST" action="${xml(next)}">${offerOther(lang)}</Gather>`, `<Redirect method="POST">${xml(next)}</Redirect>`);
}

/** Say something and wait for one key. Said twice, then the call goes on to whatever follows. */
export function gatherTag(action: string, spoken: string): string {
  return `<Gather numDigits="1" timeout="6" method="POST" action="${xml(action)}">${spoken}<Pause length="3"/>${spoken}</Gather>`;
}

// Trade words that are easy to mishear on a phone line.
const HINTS: Record<CallLang, string> = {
  es: "presupuesto,estimado,depósito,factura,molduras,drywall,tablaroca,canaletas,deck,pintura,cerca,zacate,mulch,pies cuadrados,yardas",
  en: "estimate,deposit,invoice,trim,drywall,gutters,deck,fence,mulch,sod,square feet,baseboards,primer,pavers,yardage",
};

// How Twilio decides someone finished talking. By default it waits out a silence, which is
// slow and never comes with a TV on. Smart formatting also holds words back to tidy up numbers. English uses Deepgram Flux, which Twilio recommends for
// noisy calls; Spanish uses Twilio's own turn detection, since Twilio doesn't say which
// Spanish setting Flux accepts.
const LISTENING: Record<CallLang, Record<string, string>> = {
  en: { transcriptionProvider: "Deepgram", speechModel: "flux", eotThreshold: "0.75", speechTimeout: "1500" },
  es: { transcriptionProvider: "Deepgram", turnDetection: "true", turnMinSilence: "300", speechTimeout: "1500", deepgramSmartFormat: "false" },
};

/** Connects one side of the call to the live translator. "plain" leaves out the faster listening, in case Twilio refuses it. */
export function relayTag(opts: { wsUrl: string; doneUrl: string; lang: CallLang; greeting: string; callId: string; side: Side; token: string; plain?: boolean }): string {
  const attrs: Record<string, string> = {
    url: opts.wsUrl,
    language: LOCALE[opts.lang],
    welcomeGreeting: sayName(opts.greeting, opts.lang),
    // Talking over the voice never cuts a translation off, and what was said is still translated.
    welcomeGreetingInterruptible: "none",
    interruptible: "none",
    reportInputDuringAgentSpeech: "speech",
    // Don't translate our own voice coming back from a speakerphone.
    echoPromptFiltering: "true",
    // The translator already writes numbers out as words; having the voice do it is slower.
    elevenlabsTextNormalization: "off",
    // Who is talking, to measure the delay (call-timing.ts).
    events: "speaker-events",
    // The server connection lasts 5 minutes at a time; Twilio reconnects without dropping the call.
    applicationReconnect: "true",
    hints: HINTS[opts.lang],
    ...(opts.plain ? {} : LISTENING[opts.lang]),
  };
  const list = Object.entries(attrs).map(([k, v]) => `${k}="${xml(v)}"`).join(" ");
  const params = Object.entries({ call: opts.callId, side: opts.side, token: opts.token }).map(([k, v]) => `<Parameter name="${k}" value="${xml(v)}"/>`).join("");
  return `<Connect action="${xml(opts.doneUrl)}" method="POST"><ConversationRelay ${list}>${params}</ConversationRelay></Connect>`;
}

/**
 * A customer calls the shared Cuadrix number: the businesses that were in touch
 * with that number, most recent first, one entry each.
 */
export function businessesForCaller<T extends { business_id: string; at: string | null }>(contacts: T[], max = 4): T[] {
  const time = (c: T) => new Date(c.at ?? 0).getTime();
  const seen = new Set<string>();
  return [...contacts].sort((a, b) => time(b) - time(a)).filter((c) => !seen.has(c.business_id) && seen.add(c.business_id)).slice(0, max);
}

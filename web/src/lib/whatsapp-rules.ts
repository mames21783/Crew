// The rules of the translated WhatsApp inbox, with no database or network,
// so they can be tested. The sending itself is in whatsapp.ts.
import { createHmac, timingSafeEqual } from "node:crypto";
import { normalizePhone } from "./phone.ts";

const HOUR = 3600 * 1000;

/** "+19145550142" for any phone an owner typed, or null when it can't be a WhatsApp number. */
export function waPhone(raw: string | null | undefined): string | null {
  return normalizePhone(String(raw ?? ""));
}

/** Twilio writes WhatsApp numbers as "whatsapp:+19145550142". */
export function fromWaAddress(address: string | null | undefined): string | null {
  const v = String(address ?? "").trim().replace(/^whatsapp:/i, "");
  return normalizePhone(v);
}

/**
 * WhatsApp lets a business write freely only within 24 hours of the customer's
 * last message. Outside that, only a template Meta approved can go out.
 * Five minutes of margin, so a message never fails at the edge.
 */
export function windowOpen(lastInboundAt: string | null | undefined, now = new Date()): boolean {
  if (!lastInboundAt) return false;
  const age = now.getTime() - new Date(lastInboundAt).getTime();
  return age >= -5 * 60 * 1000 && age < 24 * HOUR - 5 * 60 * 1000;
}

export type RouteCandidate = { id: string; business_id: string; last_outbound_at: string | null; last_message_at: string | null };

/**
 * Every pilot shares one Cuadrix number, so a customer's reply goes to the
 * business that wrote to them most recently.
 */
export function pickConversation<T extends RouteCandidate>(candidates: T[]): T | null {
  const time = (c: RouteCandidate) => new Date(c.last_outbound_at ?? c.last_message_at ?? 0).getTime();
  return [...candidates].sort((a, b) => time(b) - time(a))[0] ?? null;
}

/**
 * Template values can't have line breaks, tabs or long runs of spaces (Meta's rule),
 * can't be empty, and should stay short.
 */
export function templateValue(text: string | null | undefined, fallback = "-", max = 900): string {
  const v = String(text ?? "").replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim().slice(0, max).trim();
  return v || fallback;
}

/** Messages written freely carry the business name on top, because every business shares the Cuadrix number. */
export function withBusinessName(business: string, text: string): string {
  return `*${business.trim()}*\n${text.trim()}`;
}

export type MessageStatus = "queued" | "sent" | "delivered" | "read" | "failed" | "received" | "demo";

/** Twilio's status words to ours. Never goes backwards (a late "sent" can't undo "read"). */
export function nextStatus(current: MessageStatus, twilio: string): MessageStatus {
  const order: MessageStatus[] = ["queued", "sent", "delivered", "read"];
  const incoming: MessageStatus | null =
    twilio === "failed" || twilio === "undelivered" ? "failed"
      : twilio === "read" ? "read"
        : twilio === "delivered" ? "delivered"
          : twilio === "sent" ? "sent"
            : twilio === "queued" || twilio === "accepted" || twilio === "sending" ? "queued"
              : null;
  if (!incoming) return current;
  if (incoming === "failed") return current === "read" || current === "delivered" ? current : "failed";
  if (current === "failed" || current === "received" || current === "demo") return current;
  return order.indexOf(incoming) > order.indexOf(current) ? incoming : current;
}

/** What Twilio's error codes mean for the owner. */
export function sendProblem(code: number | null | undefined): "window" | "template" | "number" | "other" {
  if (code === 63016) return "window"; // outside the 24-hour window without a template
  if (code === 63112 || code === 63027 || code === 63041 || code === 63049) return "template";
  if (code === 21211 || code === 63003 || code === 63024 || code === 21614) return "number"; // not a WhatsApp number
  return "other";
}

// ----------------------------------------------------------------------------
// Signature: proves a request really came from Twilio.
// ----------------------------------------------------------------------------

/** Twilio's signature: HMAC-SHA1 of the URL plus every form field (sorted by name), in base64. */
export function twilioSignature(authToken: string, url: string, params: Record<string, string>): string {
  const data = Object.keys(params).sort().reduce((acc, key) => acc + key + params[key], url);
  return createHmac("sha1", authToken).update(Buffer.from(data, "utf-8")).digest("base64");
}

/** True when the signature matches one of the addresses the request may have been sent to. */
export function validTwilioSignature(authToken: string, signature: string | null, urls: string[], params: Record<string, string>): boolean {
  if (!authToken || !signature) return false;
  const given = Buffer.from(signature);
  return [...new Set(urls)].some((url) => {
    const expected = Buffer.from(twilioSignature(authToken, url, params));
    return expected.length === given.length && timingSafeEqual(expected, given);
  });
}

// ----------------------------------------------------------------------------
// Templates: the messages Meta must approve before Cuadrix can start a chat.
// ----------------------------------------------------------------------------

export type TemplateKey = "estimate" | "invoice" | "message" | "owner_alert" | "agreement_signed" | "problem_report" | "owner_weekly" | "founder_alert" | "owner_paperwork" | "help_reply" | HelpStepsKey;
export type TemplateLang = "en" | "es";

/** An answer in steps, one per line. A value can't hold a line break, so each number of steps needs its own template. */
export type HelpStepsKey = "help_steps_2" | "help_steps_3" | "help_steps_4" | "help_steps_5";
export const helpStepsKey = (steps: number): HelpStepsKey | null => (steps >= 2 && steps <= 5 ? `help_steps_${steps as 2 | 3 | 4 | 5}` : null);

export type TemplateDef = {
  key: TemplateKey;
  lang: TemplateLang;
  /** Name in Twilio and Meta. Lowercase, digits and underscores only. Change the version to submit new wording. */
  name: string;
  body: string;
  /** Example values Meta sees when it reviews the template. */
  sample: Record<string, string>;
};

const V = "v1";

const HELP_STEPS_SAMPLE = {
  en: ["Tap the gear for Settings.", "Tap Prices.", "Tap the price you want to change.", "Type the new price.", "Tap Save."],
  es: ["Toca el engrane de Ajustes.", "Toca Precios.", "Toca el precio que quieres cambiar.", "Escribe el precio nuevo.", "Toca Guardar."],
};
/** {{1}} is the name, then the steps, and the link comes last. */
function helpSteps(lang: TemplateLang, steps: 2 | 3 | 4 | 5): TemplateDef {
  const lines = Array.from({ length: steps }, (_, i) => `${lang === "es" ? "Paso" : "Step"} ${i + 1}: {{${i + 2}}}`).join("\n\n");
  const link = `{{${steps + 2}}}`;
  return {
    key: `help_steps_${steps}`, lang, name: `cuadrix_help_steps_${steps}_${lang}_${V}`,
    body: lang === "es"
      ? `Hola {{1}}, estos son los pasos que pediste en tu mensaje a Cuadrix:\n\n${lines}\n\nMíralos aquí, o dinos si todavía necesitas ayuda: ${link}\n\nEste chat es automático.`
      : `Hi {{1}}, here are the steps you asked for in your message to Cuadrix:\n\n${lines}\n\nSee them here, or tell us if you still need help: ${link}\n\nThis chat is automatic.`,
    sample: Object.fromEntries(["Luis", ...HELP_STEPS_SAMPLE[lang].slice(0, steps), "https://cuadrix.app/help"].map((v, i) => [String(i + 1), v])),
  };
}

export const TEMPLATES: TemplateDef[] = [
  {
    key: "estimate", lang: "en", name: `cuadrix_estimate_en_${V}`,
    body: "Hi {{1}}, this is {{2}}, sending you your estimate through Cuadrix. You can see it and approve it here: {{3}}\n\nReply to this message with any questions.",
    sample: { "1": "Sarah", "2": "Rivera Painting", "3": "https://cuadrix.app/e/3f9a1c2b7d" },
  },
  {
    key: "estimate", lang: "es", name: `cuadrix_estimate_es_${V}`,
    body: "Hola {{1}}, le escribe {{2}} por Cuadrix con su presupuesto. Puede verlo y aprobarlo aquí: {{3}}\n\nResponda a este mensaje si tiene preguntas.",
    sample: { "1": "Rosa", "2": "Rivera Painting", "3": "https://cuadrix.app/e/3f9a1c2b7d" },
  },
  {
    key: "invoice", lang: "en", name: `cuadrix_invoice_en_${V}`,
    body: "Hi {{1}}, this is {{2}}, sending you your invoice through Cuadrix. You can see it and pay it here: {{3}}\n\nReply to this message with any questions.",
    sample: { "1": "Sarah", "2": "Rivera Painting", "3": "https://cuadrix.app/i/8b2e4d6f1a" },
  },
  {
    key: "invoice", lang: "es", name: `cuadrix_invoice_es_${V}`,
    body: "Hola {{1}}, le escribe {{2}} por Cuadrix con su factura. Puede verla y pagarla aquí: {{3}}\n\nResponda a este mensaje si tiene preguntas.",
    sample: { "1": "Rosa", "2": "Rivera Painting", "3": "https://cuadrix.app/i/8b2e4d6f1a" },
  },
  {
    key: "message", lang: "en", name: `cuadrix_message_en_${V}`,
    body: "Hi {{1}}, {{2}} sent you a message about your project:\n\n{{3}}\n\nReply to this message to answer.",
    sample: { "1": "Sarah", "2": "Rivera Painting", "3": "We can start on Monday at 8 AM. Does that work for you?" },
  },
  {
    key: "message", lang: "es", name: `cuadrix_message_es_${V}`,
    body: "Hola {{1}}, {{2}} le mandó un mensaje sobre su proyecto:\n\n{{3}}\n\nResponda a este mensaje para contestar.",
    sample: { "1": "Rosa", "2": "Rivera Painting", "3": "Podemos empezar el lunes a las 8 de la mañana. ¿Le queda bien?" },
  },
  {
    key: "owner_alert", lang: "es", name: `cuadrix_owner_alert_es_${V}`,
    body: "Tienes un mensaje nuevo de {{1}}:\n\n{{2}}\n\nÁbrelo en Cuadrix para contestar: {{3}}\n\nSi respondes en este chat, tu cliente no lo recibe.",
    sample: { "1": "Sarah Mitchell", "2": "Perfecto. ¿Pueden empezar después del 5?", "3": "https://cuadrix.app/messages/5c1d" },
  },
  {
    key: "owner_alert", lang: "en", name: `cuadrix_owner_alert_en_${V}`,
    body: "You have a new message from {{1}}:\n\n{{2}}\n\nOpen it in Cuadrix to answer: {{3}}\n\nIf you reply in this chat, your customer won't get it.",
    sample: { "1": "Sarah Mitchell", "2": "Perfect. Can you start after the 5th?", "3": "https://cuadrix.app/messages/5c1d" },
  },
  {
    key: "agreement_signed", lang: "es", name: `cuadrix_agreement_signed_es_${V}`,
    body: "Hola {{1}}, Cuadrix ya firmó tu acuerdo de prueba, así que está completo. Tu copia firmada está aquí: {{2}}\n\nGracias por probar Cuadrix.",
    sample: { "1": "Luis", "2": "https://cuadrix.app/agreement" },
  },
  {
    key: "agreement_signed", lang: "en", name: `cuadrix_agreement_signed_en_${V}`,
    body: "Hi {{1}}, Cuadrix signed your pilot agreement, so it is now complete. Your signed copy is here: {{2}}\n\nThank you for trying Cuadrix.",
    sample: { "1": "Luis", "2": "https://cuadrix.app/agreement" },
  },
  // To Michael only (the founder), when someone taps "Report a problem". English only.
  {
    key: "problem_report", lang: "en", name: `cuadrix_problem_report_en_${V}`,
    body: "New problem report from {{1}} on the {{2}} screen:\n\n{{3}}\n\nSee the screenshot in Cuadrix HQ: {{4}}\n\nThis is an automatic notice from the Cuadrix app.",
    sample: { "1": "Luis (Rivera Painting)", "2": "/estimates/new", "3": "The total did not update after I changed the price.", "4": "https://cuadrix.app/founder/problems" },
  },
  // Every Monday morning to each owner (they can turn it off in Ajustes).
  {
    key: "owner_weekly", lang: "es", name: `cuadrix_owner_weekly_es_${V}`,
    body: "Buenos días {{1}}, así va tu negocio en Cuadrix:\n\nCobraste la semana pasada: {{2}}\nTe deben: {{3}}\nEstimados esperando respuesta: {{4}}\n\nMira los detalles aquí: {{5}}\n\nPuedes apagar este resumen en Ajustes.",
    sample: { "1": "Luis", "2": "$2,450", "3": "$1,200", "4": "2 ($4,800)", "5": "https://cuadrix.app/report" },
  },
  {
    key: "owner_weekly", lang: "en", name: `cuadrix_owner_weekly_en_${V}`,
    body: "Good morning {{1}}, here is how your business is doing in Cuadrix:\n\nCollected last week: {{2}}\nOwed to you: {{3}}\nEstimates waiting for an answer: {{4}}\n\nSee the details here: {{5}}\n\nYou can turn this summary off in Settings.",
    sample: { "1": "Luis", "2": "$2,450", "3": "$1,200", "4": "2 ($4,800)", "5": "https://cuadrix.app/report" },
  },
  // To the owner: a license, insurance or permit is about to expire (0026).
  {
    key: "owner_paperwork", lang: "es", name: `cuadrix_owner_paperwork_es_${V}`,
    body: "Hola {{1}}, un aviso de Cuadrix: {{2}}, {{3}}.\n\nRenuévalo a tiempo para seguir trabajando sin problemas. Míralo aquí: {{4}}\n\nCuando lo renueves, cambia la fecha en Cuadrix.",
    sample: { "1": "Luis", "2": "Seguro de responsabilidad (Progressive)", "3": "vence el 15 de enero", "4": "https://cuadrix.app/papers" },
  },
  {
    key: "owner_paperwork", lang: "en", name: `cuadrix_owner_paperwork_en_${V}`,
    body: "Hi {{1}}, a notice from Cuadrix: {{2}}, {{3}}.\n\nRenew it in time to keep working without problems. See it here: {{4}}\n\nWhen you renew it, update the date in Cuadrix.",
    sample: { "1": "Luis", "2": "Liability insurance (Progressive)", "3": "expires on January 15", "4": "https://cuadrix.app/papers" },
  },
  // To the owner: the answer to what they asked in Help or in a phone message (0060).
  {
    key: "help_reply", lang: "es", name: `cuadrix_help_reply_es_${V}`,
    body: "Hola {{1}}, esta es la respuesta a tu mensaje a Cuadrix:\n\n{{2}}\n\nMírala aquí, o dinos si todavía necesitas ayuda: {{3}}\n\nEste chat es automático.",
    sample: { "1": "Luis", "2": "Toca Ajustes y luego Precios. Cambia el precio y guarda.", "3": "https://cuadrix.app/help" },
  },
  {
    key: "help_reply", lang: "en", name: `cuadrix_help_reply_en_${V}`,
    body: "Hi {{1}}, here is the answer to your message to Cuadrix:\n\n{{2}}\n\nSee it here, or tell us if you still need help: {{3}}\n\nThis chat is automatic.",
    sample: { "1": "Luis", "2": "Tap Settings and then Prices. Change the price and save.", "3": "https://cuadrix.app/help" },
  },
  ...([2, 3, 4, 5] as const).flatMap((n) => [helpSteps("es", n), helpSteps("en", n)]),
  // To Michael only: app crashes and the daily check (quiet owners, new reports). English only.
  {
    key: "founder_alert", lang: "en", name: `cuadrix_founder_alert_en_${V}`,
    body: "Cuadrix app notice: {{1}}\n\nOpen Cuadrix HQ: {{2}}\n\nThis is an automatic notice from the Cuadrix app.",
    sample: { "1": "1 owner quiet 5+ days: Rivera Painting (6 days) · 2 new problem reports", "2": "https://cuadrix.app/founder" },
  },
];

export function findTemplate(key: TemplateKey, lang: TemplateLang): TemplateDef {
  return TEMPLATES.find((t) => t.key === key && t.lang === lang) ?? TEMPLATES.find((t) => t.key === key && t.lang === "en")!;
}

/** The template's words with the values filled in: what the customer reads. */
export function renderTemplate(def: TemplateDef, values: Record<string, string>): string {
  return def.body.replace(/\{\{(\d+)\}\}/g, (_, n: string) => values[n] ?? "");
}

// ----------------------------------------------------------------------------
// Demo replies: what the sample customer "answers" in demo mode.
// ----------------------------------------------------------------------------

export const DEMO_REPLIES: { en: string; es: string }[] = [
  { en: "Sounds good, thank you! Does that include the ceilings?", es: "¡Suena bien, gracias! ¿Eso incluye los techos?" },
  { en: "Great. Can you start next Monday?", es: "Perfecto. ¿Puede empezar el próximo lunes?" },
  { en: "Perfect, see you then. I'll leave the side gate open.", es: "Perfecto, nos vemos. Dejaré abierta la puerta del costado." },
  { en: "Thanks! I'll show it to my husband tonight and let you know.", es: "¡Gracias! Se lo enseño a mi esposo esta noche y le aviso." },
];

export const DEMO_DOC_REPLY = { en: "Thanks! I'll take a look tonight.", es: "¡Gracias! Lo reviso esta noche." };

export type MediaKind = "voice" | "photo" | "video" | "file";

/** What a customer sent, from its file type ("audio/ogg" is a WhatsApp voice note). */
export function mediaKind(contentType: string | null | undefined): MediaKind {
  const type = String(contentType ?? "").toLowerCase();
  if (type.startsWith("audio/")) return "voice";
  if (type.startsWith("image/")) return "photo";
  if (type.startsWith("video/")) return "video";
  return "file";
}

/** Short name for the owner's alerts and the inbox list, in the owner's language. */
export const MEDIA_LABEL: Record<"en" | "es", Record<MediaKind, string>> = {
  en: { voice: "🎤 Voice note", photo: "📷 Photo", video: "🎬 Video", file: "📎 File" },
  es: { voice: "🎤 Nota de voz", photo: "📷 Foto", video: "🎬 Video", file: "📎 Archivo" },
};

/** File name ending for a saved copy, so it opens the right way when downloaded. */
export function mediaExtension(contentType: string): string {
  const type = contentType.toLowerCase().split(";")[0].trim();
  const known: Record<string, string> = {
    "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/aac": "aac", "audio/amr": "amr", "audio/webm": "webm",
    "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/heic": "heic",
    "video/mp4": "mp4", "video/3gpp": "3gp", "video/quicktime": "mov",
    "application/pdf": "pdf", "text/vcard": "vcf", "text/x-vcard": "vcf",
  };
  return known[type] ?? "bin";
}

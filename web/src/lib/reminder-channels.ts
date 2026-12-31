// How an automatic reminder reaches the customer: WhatsApp, a text message (SMS),
// email, or a mix, as the owner chose in Ajustes → Recordatorios automáticos.
// Pure, so it can be tested.

import { customerText } from "./estimate-text.ts";

export type Channel = "whatsapp" | "sms" | "email";
/** The owner's choice. A missing value (before 0052 ran, or a new business) means on. */
export type ChannelSettings = { by_whatsapp?: boolean | null; by_sms?: boolean | null; by_email?: boolean | null };
export type Reachable = { phone?: string | null; email?: string | null };

const on = (v: boolean | null | undefined) => v !== false;

export function channelChoice(s: ChannelSettings) {
  return { whatsapp: on(s.by_whatsapp), sms: on(s.by_sms), email: on(s.by_email) };
}

/** A plain email address check: something@something.tld, no spaces. */
export function goodEmail(raw: string | null | undefined): string | null {
  const v = String(raw ?? "").trim();
  return v.length <= 200 && /^[^\s@<>",]+@[^\s@<>",]+\.[a-z]{2,}$/i.test(v) ? v : null;
}

/**
 * The channels a reminder will try, in order: WhatsApp first (or text message when
 * WhatsApp is off), and email too when the customer has one. Empty: nobody to write to.
 */
export function plannedChannels(s: ChannelSettings, c: Reachable | null | undefined): Channel[] {
  if (!c) return [];
  const pick = channelChoice(s);
  const out: Channel[] = [];
  if (String(c.phone ?? "").trim()) {
    if (pick.whatsapp) out.push("whatsapp");
    else if (pick.sms) out.push("sms");
  }
  if (pick.email && goodEmail(c.email)) out.push("email");
  return out;
}

/**
 * After WhatsApp fails: try a text message instead? Only when the owner allows texts
 * and the failure means WhatsApp can't reach this person (not on WhatsApp, or the
 * message template isn't approved yet). Never after an unknown error, which could
 * mean the WhatsApp went out after all.
 */
export function textInstead(s: ChannelSettings, whatsappProblem: string): boolean {
  return channelChoice(s).sms && ["number", "template", "window", "config"].includes(whatsappProblem);
}

type Lang = "es" | "en";

/** A text message: who it's from, the words, and how to stop them (US carriers expect it). */
export function smsBody(business: string, text: string, lang: Lang, withStop = true): string {
  const stop = !withStop ? "" : lang === "es" ? " Responda STOP para no recibir más." : " Reply STOP to opt out.";
  const via = lang === "es" ? "vía Cuadrix" : "via Cuadrix";
  return `${business.trim()} ${via}: ${text.trim()}${stop}`.slice(0, 640);
}

/** The first text after a customer checks "Text me about this job". Also pasted into the 10DLC campaign form. */
export function smsWelcome(business: string, lang: Lang): string {
  return lang === "es"
    ? `Cuadrix: Ya está inscrito para recibir textos de ${business.trim()} sobre su trabajo. La cantidad varía. Pueden aplicar tarifas de mensajes y datos. Responda HELP para ayuda, STOP para cancelar.`
    : `Cuadrix: You're signed up for texts from ${business.trim()} about your job. Msg frequency varies. Msg & data rates may apply. Reply HELP for help, STOP to opt out.`;
}

const SUBJECT: Record<Lang, Record<string, (b: string, n?: number) => string>> = {
  en: {
    estimate: (b, n) => `Your estimate #${n} from ${b}`,
    invoice: (b, n) => `Reminder: invoice #${n} from ${b}`,
    appointment: (b) => `${b}: see you tomorrow`,
    review: (b) => `Thank you from ${b}`,
  },
  es: {
    estimate: (b, n) => `Su presupuesto #${n} de ${b}`,
    invoice: (b, n) => `Recordatorio: factura #${n} de ${b}`,
    appointment: (b) => `${b}: nos vemos mañana`,
    review: (b) => `Gracias de parte de ${b}`,
  },
};

export function emailSubject(kind: string, business: string, lang: Lang, number?: number): string {
  return (SUBJECT[lang][kind] ?? SUBJECT[lang].appointment)(business.trim(), number).slice(0, 200);
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The email: the same words as the WhatsApp, with the link as a button. Plain and readable on a phone. */
export function emailBody(v: { business: string; text: string; link?: string; lang: Lang; canReply: boolean }): { html: string; text: string } {
  const { business, lang } = v;
  const words = v.link ? v.text.replace(v.link, "").replace(/\s{2,}/g, " ").trim() : v.text.trim();
  // Asking for another day is a side door, not what the email is for: outlined instead of filled.
  const reschedule = Boolean(v.link?.includes("/j/"));
  const button = reschedule ? customerText[lang].reschedule : lang === "es"
    ? (v.link?.includes("/i/") ? "Ver y pagar" : "Ver")
    : (v.link?.includes("/i/") ? "View and pay" : "View");
  const foot = lang === "es"
    ? `Enviado por Cuadrix de parte de ${business}.${v.canReply ? " Puede contestar este correo." : ""}`
    : `Sent by Cuadrix for ${business}.${v.canReply ? " You can reply to this email." : ""}`;
  const html = [
    `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;font-size:16px;line-height:1.5;color:#1f2937;max-width:520px;margin:0 auto;padding:16px">`,
    `<p style="font-weight:700;font-size:18px;margin:0 0 12px">${esc(business)}</p>`,
    `<p style="margin:0 0 16px">${esc(words)}</p>`,
    v.link ? `<p style="margin:0 0 16px"><a href="${esc(v.link)}" style="display:inline-block;${reschedule ? "background:#fff;color:#0f766e;border:2px solid #0f766e" : "background:#0f766e;color:#fff"};text-decoration:none;font-weight:600;padding:12px 20px;border-radius:12px">${button}</a></p>` : "",
    v.link ? `<p style="margin:0 0 16px;font-size:13px;color:#6b7280;word-break:break-all">${esc(v.link)}</p>` : "",
    `<p style="margin:24px 0 0;font-size:12px;color:#9ca3af">${esc(foot)}</p>`,
    `</div>`,
  ].join("");
  return { html, text: `${v.text.trim()}\n\n— ${foot}` };
}

/**
 * The email to the owner about their own business. No big button: on an iPhone a link in an email
 * opens the browser, never the app on the home screen, and the browser asks for a new sign-in. So
 * it says to open Cuadrix from its icon, and leaves a small link for a computer.
 */
export function ownerEmailBody(v: { business: string; text: string; link: string; lang: Lang }): { html: string; text: string } {
  const es = v.lang === "es";
  const icon = es ? "Para verlo, abre Cuadrix desde su ícono en tu teléfono." : "To see it, open Cuadrix from its icon on your phone.";
  const other = es ? "¿Estás en una computadora o no tienes el ícono?" : "On a computer, or don't have the icon?";
  const open = es ? "Ábrelo en el navegador" : "Open it in the browser";
  const may = es ? "Puede pedirte entrar." : "It may ask you to sign in.";
  const foot = es ? `Enviado por Cuadrix para ${v.business}.` : `Sent by Cuadrix for ${v.business}.`;
  const html = [
    `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;font-size:16px;line-height:1.5;color:#1f2937;max-width:520px;margin:0 auto;padding:16px">`,
    `<p style="font-weight:700;font-size:18px;margin:0 0 12px">${esc(v.business)}</p>`,
    `<p style="margin:0 0 16px">${esc(v.text.trim())}</p>`,
    `<p style="margin:0 0 16px;background:#e6f4f1;color:#134e4a;font-weight:600;padding:12px 16px;border-radius:12px">📱 ${esc(icon)}</p>`,
    `<p style="margin:0 0 16px;font-size:13px;color:#6b7280">${esc(other)} <a href="${esc(v.link)}" style="color:#6b7280;text-decoration:underline">${esc(open)}</a>. ${esc(may)}</p>`,
    `<p style="margin:24px 0 0;font-size:12px;color:#9ca3af">${esc(foot)}</p>`,
    `</div>`,
  ].join("");
  return { html, text: `${v.text.trim()}\n\n📱 ${icon}\n\n${other} ${open}: ${v.link}\n${may}\n\n— ${foot}` };
}

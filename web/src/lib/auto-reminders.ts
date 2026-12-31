// Automatic reminders: who gets one this morning, and what it says.
// Pure, so it can be tested. Written in the owner's language like a message
// the owner typed; the inbox translates it into the customer's language.

import type { Followup } from "./followups.ts";
import { plannedChannels, type Channel, type ChannelSettings } from "./reminder-channels.ts";

export type ReminderKind = "estimate" | "invoice" | "appointment" | "review";
export type ReminderSettings = { estimates: boolean; invoices: boolean; appointments: boolean; reviews?: boolean; review_link?: string } & ChannelSettings;

/** Most automatic reminders per estimate and per invoice. */
export const MAX_REMINDERS = { estimate: 2, invoice: 3, appointment: 1, review: 1 } as const;

export type PlannedReminder = {
  kind: ReminderKind;
  refId: string;
  step: number;
  customerId: string;
  /** The owner's own words, in the owner's language. */
  text: string;
  /** How it will go out (WhatsApp first, then email), as the owner chose. */
  via: Channel[];
  /** The estimate, invoice, job or review link inside the text, for the email's button. */
  link?: string;
  number?: number;
};

type Lang = "es" | "en";
const first = (name: string) => name.trim().split(/\s+/)[0] ?? "";

export function reminderText(kind: ReminderKind, lang: Lang, v: { name: string; number?: number; link?: string; when?: string; job?: string; step?: number }): string {
  const n = first(v.name);
  if (lang === "es") {
    if (kind === "estimate") return v.step && v.step > 1
      ? `Hola ${n}, le escribo otra vez por el presupuesto #${v.number}. Si tiene alguna pregunta o quiere cambiar algo, con gusto lo ajusto. Puede verlo y aprobarlo aquí: ${v.link}`
      : `Hola ${n}, ¿pudo ver el presupuesto #${v.number}? Si tiene preguntas, aquí estoy. Puede verlo y aprobarlo aquí: ${v.link}`;
    if (kind === "invoice") return `Hola ${n}, un recordatorio amable de la factura #${v.number}. Puede pagarla aquí con tarjeta o banco: ${v.link} ¡Gracias!`;
    if (kind === "review") return `Hola ${n}, ¡gracias por confiar en nosotros! Si quedó contento con el trabajo, nos ayudaría mucho una reseña en Google. Solo toma un minuto: ${v.link}`;
    return `Hola ${n}, le recordamos que vamos mañana ${v.when} para ${v.job}. ${v.link ? `¿Necesita cambiar el día? Pídalo aquí: ${v.link}` : "Si necesita cambiar algo, contésteme aquí."}`;
  }
  if (kind === "estimate") return v.step && v.step > 1
    ? `Hi ${n}, following up again on estimate #${v.number}. If you have questions or want to change anything, I'm happy to adjust it. You can see and approve it here: ${v.link}`
    : `Hi ${n}, did you get a chance to look at estimate #${v.number}? Happy to answer any questions. You can see and approve it here: ${v.link}`;
  if (kind === "invoice") return `Hi ${n}, a friendly reminder about invoice #${v.number}. You can pay it here by card or bank: ${v.link} Thank you!`;
  if (kind === "review") return `Hi ${n}, thank you for trusting us! If you're happy with the work, a Google review would help us a lot. It only takes a minute: ${v.link}`;
  return `Hi ${n}, a reminder that we're coming tomorrow ${v.when} for ${v.job}. ${v.link ? `Need to reschedule? Ask here: ${v.link}` : "If you need to change anything, just reply here."}`;
}

/**
 * The same reminder for inside Cuadrix's approved WhatsApp message, which already says
 * "Hi Ana, ..." on top and "Reply to this message" below, so neither is said twice.
 */
export function insideTemplate(text: string, name: string): string {
  const n = first(name);
  const hello = [`Hi ${n}, `, `Hola ${n}, `].find((h) => text.startsWith(h));
  return (hello ? text.slice(hello.length).replace(/\p{L}/u, (c) => c.toUpperCase()) : text)
    .replace(/just reply here\.$/, "please let us know.").replace(/contésteme aquí\.$/, "avísenos por favor.");
}

/**
 * Estimates and invoices due a reminder today: the same ones "Para hoy" shows
 * (lib/followups), while the owner's switch is on and the limit isn't reached.
 * `sent` counts the reminders already sent per estimate or invoice id.
 */
export function planFollowupReminders(
  due: Followup[],
  sent: Record<string, number>,
  settings: ReminderSettings,
  lang: Lang,
  origin: string,
): PlannedReminder[] {
  const out: PlannedReminder[] = [];
  for (const f of due) {
    const via = plannedChannels(settings, f.customer);
    if (!via.length) continue;
    if (f.kind === "estimate" && !settings.estimates) continue;
    if (f.kind === "invoice" && !settings.invoices) continue;
    const step = (sent[f.id] ?? 0) + 1;
    if (step > MAX_REMINDERS[f.kind]) continue;
    const link = `${origin}/${f.kind === "estimate" ? "e" : "i"}/${f.public_token}`;
    out.push({ kind: f.kind, refId: f.id, step, customerId: f.customer!.id, via, link, number: f.number, text: reminderText(f.kind, lang, { name: f.customer!.name, number: f.number, link, step }) });
  }
  return out;
}

export type TomorrowJob = { id: string; title: string; start_time: string | null; day: string; customer: { id: string; name: string; phone: string; email?: string } | null; status: string; public_token?: string };

/** Jobs starting tomorrow with a customer we can reach (phone or email): one reminder each. */
export function planAppointmentReminders(jobs: TomorrowJob[], tomorrow: string, already: Set<string>, settings: ReminderSettings, lang: Lang, formatTime: (t: string) => string, origin = ""): PlannedReminder[] {
  if (!settings.appointments) return [];
  return jobs
    .filter((j) => j.day === tomorrow && j.status === "scheduled" && plannedChannels(settings, j.customer).length > 0 && !already.has(j.id))
    .map((j) => ({ j, link: j.public_token ? `${origin}/j/${j.public_token}` : undefined }))
    .map(({ j, link }) => ({
      kind: "appointment" as const, link, refId: j.id, step: 1, customerId: j.customer!.id, via: plannedChannels(settings, j.customer),
      text: reminderText("appointment", lang, {
        name: j.customer!.name, link, job: j.title.charAt(0).toLowerCase() + j.title.slice(1),
        when: j.start_time ? (lang === "es" ? `a las ${formatTime(j.start_time)}` : `at ${formatTime(j.start_time)}`) : "",
      }).replace(/\s+para/, " para").replace(/ {2,}/g, " "),
    }));
}

/** A Google review link the owner can paste: https only, no spaces. */
export function cleanReviewLink(raw: string): string | null {
  const link = raw.trim();
  if (!link) return "";
  if (link.length > 300 || !/^https:\/\/\S+$/.test(link)) return null;
  try {
    new URL(link);
    return link;
  } catch {
    return null;
  }
}

/** A finished job or a paid invoice: a happy moment to ask for a review. */
export type ReviewMoment = { at: string; customer: { id: string; name: string; phone: string; email?: string } | null };

/** Ask after the work has settled for half a day, and not if it was more than two weeks ago. */
export const REVIEW_WAIT_HOURS = 12;
export const REVIEW_WINDOW_DAYS = 14;

/**
 * One review request per customer, ever (Google lets each person review a business once):
 * the morning after a job is finished or an invoice is paid. `asked` holds customer ids
 * already asked. Needs the switch on and the owner's review link.
 */
export function planReviewRequests(moments: ReviewMoment[], asked: Set<string>, settings: ReminderSettings, lang: Lang, now = new Date()): PlannedReminder[] {
  if (!settings.reviews || !settings.review_link) return [];
  const newest = now.getTime() - REVIEW_WAIT_HOURS * 3600_000;
  const oldest = now.getTime() - REVIEW_WINDOW_DAYS * 86400_000;
  const out: PlannedReminder[] = [];
  const seen = new Set(asked);
  for (const m of moments) {
    const c = m.customer;
    const at = new Date(m.at).getTime();
    const via = plannedChannels(settings, c);
    if (!c || !via.length || seen.has(c.id) || !(at <= newest && at >= oldest)) continue;
    seen.add(c.id);
    out.push({ kind: "review", refId: c.id, step: 1, customerId: c.id, via, link: settings.review_link, text: reminderText("review", lang, { name: c.name, link: settings.review_link }) });
  }
  return out;
}

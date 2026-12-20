// Automatic reminders: who gets one this morning, and what it says.
// Pure, so it can be tested. Written in the owner's language like a message
// the owner typed; the inbox translates it into the customer's language.

import type { Followup } from "./followups.ts";

export type ReminderKind = "estimate" | "invoice" | "appointment";
export type ReminderSettings = { estimates: boolean; invoices: boolean; appointments: boolean };

/** Most automatic reminders per estimate and per invoice. */
export const MAX_REMINDERS = { estimate: 2, invoice: 3, appointment: 1 } as const;

export type PlannedReminder = {
  kind: ReminderKind;
  refId: string;
  step: number;
  customerId: string;
  /** The owner's own words, in the owner's language. */
  text: string;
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
    return `Hola ${n}, le recordamos que vamos mañana ${v.when} para ${v.job}. Si necesita cambiar algo, contésteme aquí.`;
  }
  if (kind === "estimate") return v.step && v.step > 1
    ? `Hi ${n}, following up again on estimate #${v.number}. If you have questions or want to change anything, I'm happy to adjust it. You can see and approve it here: ${v.link}`
    : `Hi ${n}, did you get a chance to look at estimate #${v.number}? Happy to answer any questions. You can see and approve it here: ${v.link}`;
  if (kind === "invoice") return `Hi ${n}, a friendly reminder about invoice #${v.number}. You can pay it here by card or bank: ${v.link} Thank you!`;
  return `Hi ${n}, a reminder that we're coming tomorrow ${v.when} for ${v.job}. If you need to change anything, just reply here.`;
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
    if (!f.customer?.phone) continue;
    if (f.kind === "estimate" && !settings.estimates) continue;
    if (f.kind === "invoice" && !settings.invoices) continue;
    const step = (sent[f.id] ?? 0) + 1;
    if (step > MAX_REMINDERS[f.kind]) continue;
    const link = `${origin}/${f.kind === "estimate" ? "e" : "i"}/${f.public_token}`;
    out.push({ kind: f.kind, refId: f.id, step, customerId: f.customer.id, text: reminderText(f.kind, lang, { name: f.customer.name, number: f.number, link, step }) });
  }
  return out;
}

export type TomorrowJob = { id: string; title: string; start_time: string | null; day: string; customer: { id: string; name: string; phone: string } | null; status: string };

/** Jobs starting tomorrow with a customer who has a phone: one reminder each. */
export function planAppointmentReminders(jobs: TomorrowJob[], tomorrow: string, already: Set<string>, settings: ReminderSettings, lang: Lang, formatTime: (t: string) => string): PlannedReminder[] {
  if (!settings.appointments) return [];
  return jobs
    .filter((j) => j.day === tomorrow && j.status === "scheduled" && j.customer?.phone && !already.has(j.id))
    .map((j) => ({
      kind: "appointment" as const, refId: j.id, step: 1, customerId: j.customer!.id,
      text: reminderText("appointment", lang, {
        name: j.customer!.name, job: j.title.charAt(0).toLowerCase() + j.title.slice(1),
        when: j.start_time ? (lang === "es" ? `a las ${formatTime(j.start_time)}` : `at ${formatTime(j.start_time)}`) : "",
      }).replace(/\s+para/, " para").replace(/ {2,}/g, " "),
    }));
}

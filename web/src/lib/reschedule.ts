// A customer's request for another day (/j). Pure, so it can be tested.
import { isIsoDay, todayIso } from "./schedule.ts";

export type RequestProblem = "rescheduleNeeded" | "rescheduleDayPast";

/** What they picked or said. One of the two is enough; a day already gone is not. */
export function readRequest(rawDay: unknown, rawNote: unknown, now = new Date()): { day: string | null; note: string } | { error: RequestProblem } {
  const day = typeof rawDay === "string" && isIsoDay(rawDay) ? rawDay : null;
  const note = typeof rawNote === "string" ? rawNote.trim().slice(0, 500).trim() : "";
  if (day && day < todayIso(now)) return { error: "rescheduleDayPast" };
  return day || note ? { day, note } : { error: "rescheduleNeeded" };
}

type Lang = "es" | "en";

/** What "Listen" says on the customer's page for a job. `lines` are what the page shows, in order. */
export function jobSpeech(v: { name: string; business: string; phone: string; lang: Lang; when: string; address: string; note: string; canAsk: boolean }): string[] {
  const es = v.lang === "es";
  return [
    es ? `Hola, ${v.name}.` : `Hello, ${v.name}.`,
    ...(v.when ? [es ? `Su trabajo con ${v.business} está programado para el ${v.when}.` : `Your job with ${v.business} is scheduled for ${v.when}.`] : []),
    ...(v.when && v.address ? [es ? `La dirección es ${v.address}.` : `The address is ${v.address}.`] : []),
    ...(v.note ? [v.note] : []),
    ...(v.canAsk ? (es
      ? ["Si necesita otro día, elija el que le quede mejor, o toque Hablar y díganos.", "Después toque el botón verde, Enviar mi solicitud.", `Esto solo envía una solicitud. ${v.business} le dará el día nuevo.`]
      : ["If you need another day, pick the one that works better, or tap Talk and tell us.", "Then tap the green button, Send my request.", `This only sends a request. ${v.business} will give you the new day.`]) : []),
    ...(v.phone ? [es ? `Para llamar a ${v.business}, toque el número de teléfono al final de la página.` : `To call ${v.business}, tap the phone number at the bottom of the page.`] : []),
  ];
}

// Pure helpers for jobs on the calendar. No database, so they can be tested.
// Days are plain "YYYY-MM-DD" strings in the business's time zone.

import { BUSINESS_TIME_ZONE } from "./dates.ts";

export type JobStatus = "scheduled" | "started" | "done" | "canceled";

/** Today's date in the business's time zone, as YYYY-MM-DD. */
export function todayIso(now = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: BUSINESS_TIME_ZONE });
}

/** True once a job's day and start time are behind us (New York time). */
export function startPassed(job: { day: string; start_time: string | null }, now = new Date()): boolean {
  const today = todayIso(now);
  if (job.day !== today) return job.day < today;
  const clock = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: BUSINESS_TIME_ZONE });
  return Boolean(job.start_time) && job.start_time!.slice(0, 5) < clock;
}

/** Adds whole days to a YYYY-MM-DD date. */
export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The Monday of the week that holds this day. */
export function mondayOf(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  return addDays(iso, -((d.getUTCDay() + 6) % 7));
}

/** The last day a job runs (a 3-day job starting Monday ends Wednesday). */
export function lastDay(job: { day: string; days?: number | null }): string {
  return addDays(job.day, Math.max(1, job.days ?? 1) - 1);
}

/** True when the job is on this day (multi-day jobs are on each of their days). */
export function isOnDay(job: { day: string; days?: number | null }, iso: string): boolean {
  return job.day <= iso && iso <= lastDay(job);
}

/** "Día 2 de 3" for multi-day jobs, or null for one-day jobs. */
export function dayOfJob(job: { day: string; days?: number | null }, iso: string): { n: number; of: number } | null {
  const of = Math.max(1, job.days ?? 1);
  if (of === 1 || !isOnDay(job, iso)) return null;
  const n = Math.round((Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${job.day}T12:00:00Z`)) / 86_400_000) + 1;
  return { n, of };
}

/** Jobs for one day, earliest start first; jobs with no start time go last, canceled jobs are left out. */
export function jobsForDay<T extends { day: string; days?: number | null; start_time?: string | null; status: JobStatus }>(jobs: T[], iso: string): T[] {
  return jobs
    .filter((j) => j.status !== "canceled" && isOnDay(j, iso))
    .sort((a, b) => (a.start_time ?? "99").localeCompare(b.start_time ?? "99"));
}

/** "8:00 a. m." / "8:00 AM" from a "08:00:00" time. */
export function formatTime(time: string | null | undefined, lang: "es" | "en"): string {
  if (!time) return "";
  const [h, m] = time.split(":").map(Number);
  const d = new Date(Date.UTC(2000, 0, 1, h, m));
  return d.toLocaleTimeString(lang === "es" ? "es-US" : "en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
}

/** Every day shown on a month calendar: whole weeks, Monday first. */
export function monthGrid(iso: string): string[] {
  const first = `${iso.slice(0, 7)}-01`;
  const next = addMonths(iso, 1);
  const out: string[] = [];
  for (let d = mondayOf(first); d < next || out.length % 7; d = addDays(d, 1)) out.push(d);
  return out;
}

/** The first day of the month n months away. */
export function addMonths(iso: string, n: number): string {
  const [y, m] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1, 12)).toISOString().slice(0, 10);
}

/** Seven days from a Monday, with short weekday names. */
export function weekOf(monday: string, lang: "es" | "en", today = todayIso()) {
  const locale = lang === "es" ? "es-US" : "en-US";
  return Array.from({ length: 7 }, (_, i) => {
    const key = addDays(monday, i);
    const d = new Date(`${key}T12:00:00Z`);
    return {
      key,
      weekday: d.toLocaleDateString(locale, { weekday: "short", timeZone: "UTC" }).replace(".", ""),
      day: d.getUTCDate(),
      today: key === today,
    };
  });
}

/** A Google Maps link that gives directions to an address. */
export function mapsLink(address: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
}

/** True for a real YYYY-MM-DD date. */
export function isIsoDay(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`))
    && new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
}

// Paperwork reminders and 1099 totals. Pure, so it can be tested.

import { entryDay, entryHours, isDaily, round2, type PayRate, type TimeEntry } from "./hours.ts";

export const PAPER_KINDS = ["license", "insurance", "workers_comp", "vehicle", "permit", "certification", "tax", "other"] as const;
export type PaperKind = (typeof PAPER_KINDS)[number];
export type Paper = { id: string; kind: PaperKind; name: string; number: string; expires_on: string | null; notes: string };

/** Days between two YYYY-MM-DD days (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
}

export type PaperState = "none" | "ok" | "soon" | "expired";

/** Where a paper stands today: expired, expiring within 30 days, fine, or no date. */
export function paperStatus(expiresOn: string | null, today: string): { state: PaperState; days: number | null } {
  if (!expiresOn) return { state: "none", days: null };
  const days = daysBetween(today, expiresOn);
  return { state: days < 0 ? "expired" : days <= 30 ? "soon" : "ok", days };
}

/**
 * Which warning is due: 1 = 30 days before, 2 = 7 days before, 3 = expired.
 * Each is sent once (reminder_log). Only the newest due step goes out, so a paper
 * added 5 days before it expires gets the 7-day warning, not both.
 */
export function paperAlertStep(expiresOn: string | null, today: string): 1 | 2 | 3 | null {
  if (!expiresOn) return null;
  const days = daysBetween(today, expiresOn);
  if (days < 0) return days >= -30 ? 3 : null; // stop nagging a month after
  if (days <= 7) return 2;
  if (days <= 30) return 1;
  return null;
}

/** Papers sorted: expired first, then soonest to expire, then the ones without a date. */
export function sortPapers<T extends Pick<Paper, "expires_on" | "name">>(papers: T[]): T[] {
  return [...papers].sort((a, b) => (a.expires_on ?? "9999").localeCompare(b.expires_on ?? "9999") || a.name.localeCompare(b.name));
}

/**
 * The IRS 1099-NEC line: $600 for payments through 2025; $2,000 for payments
 * made in 2026 (One Big Beautiful Bill Act), indexed for inflation after that.
 */
export function threshold1099Cents(year: number): number {
  return year >= 2026 ? 200_000 : 60_000;
}

export type Person1099 = { id: string; name: string; hourly_cents: number; employee: boolean; w9_on_file: boolean } & PayRate;
export type Total1099 = Person1099 & { hours: number; days: number; cents: number; needs1099: boolean };

/**
 * What each contractor earned in a year from the time clock (hours x their rate,
 * no overtime for contractors), and who crosses the 1099-NEC line. People on
 * payroll get a W-2 instead, so they're listed but never flagged.
 */
export function totals1099(entries: TimeEntry[], people: Person1099[], year: number, now = new Date()): Total1099[] {
  const line = threshold1099Cents(year);
  return people.map((p) => {
    const mine = entries.filter((e) => e.crew_member_id === p.id && entryDay(e).startsWith(`${year}-`) && e.clock_out);
    const hours = mine.reduce((n, e) => n + entryHours(e, now), 0);
    const days = new Set(mine.map(entryDay)).size;
    const cents = isDaily(p) ? days * Number(p.day_cents ?? 0) : Math.round(round2(hours) * p.hourly_cents);
    return { ...p, hours: round2(hours), days, cents, needs1099: !p.employee && cents >= line };
  }).sort((a, b) => b.cents - a.cents);
}

const cell = (v: string | number) => {
  const s = String(v);
  return /[",\r\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** The 1099 file for the accountant. */
export function csv1099(rows: Total1099[], year: number): string {
  const out: (string | number)[][] = [["Name", "Year", "Type", "Hours", "Hourly rate", "Paid (from time clock)", "Needs 1099-NEC", "W-9 on file", "Pay type", "Day rate", "Days worked"]];
  for (const r of rows) {
    const daily = isDaily(r);
    out.push([r.name, year, r.employee ? "Employee (W-2)" : "Contractor", r.hours.toFixed(2), daily ? "" : (r.hourly_cents / 100).toFixed(2),
      (r.cents / 100).toFixed(2), r.needs1099 ? "Yes" : "No", r.employee ? "" : r.w9_on_file ? "Yes" : "No",
      daily ? "Daily" : "Hourly", daily ? (Number(r.day_cents ?? 0) / 100).toFixed(2) : "", r.days]);
  }
  return out.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

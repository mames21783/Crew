// Time clock math: hours per shift, per day and per week, overtime and pay,
// and the payroll file. Pure, so it can be tested. Days are New York days.

import { BUSINESS_TIME_ZONE } from "./dates.ts";

export type TimeEntry = {
  id: string;
  crew_member_id: string;
  job_id: string | null;
  clock_in: string;
  clock_out: string | null;
  in_lat?: number | null;
  in_lng?: number | null;
  source?: "self" | "manager";
};

/** Weekly hours past this are overtime (paid 1.5x under federal and New York rules). */
export const OVERTIME_AFTER_HOURS = 40;
/** An open shift stops counting after this, so a forgotten "Salir" doesn't become 3 days of pay. */
export const MAX_OPEN_HOURS = 16;

/** Hours in one shift. A shift still open counts up to now (capped). */
export function entryHours(e: Pick<TimeEntry, "clock_in" | "clock_out">, now = new Date()): number {
  const start = Date.parse(e.clock_in);
  const end = e.clock_out ? Date.parse(e.clock_out) : Math.min(now.getTime(), start + MAX_OPEN_HOURS * 3600_000);
  return Math.max(0, (end - start) / 3600_000);
}

/** The New York day a shift started on (YYYY-MM-DD). */
export function entryDay(e: Pick<TimeEntry, "clock_in">): string {
  return new Date(e.clock_in).toLocaleDateString("en-CA", { timeZone: BUSINESS_TIME_ZONE });
}

/** Hours rounded to 2 decimals, for showing and for payroll. */
export const round2 = (n: number) => Math.round(n * 100) / 100;

/** "7 h 30 min" / "7h 30m". */
export function formatHours(hours: number, lang: "es" | "en"): string {
  const total = Math.round(hours * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (lang === "es") return m ? `${h} h ${m} min` : `${h} h`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/**
 * How someone is paid: by the hour, or a fixed amount per day worked (common for
 * crews in the trades). A day counts when they clock in at least once that day.
 */
export type PayRate = { pay_type?: "hourly" | "daily" | null; hourly_cents: number; day_cents?: number | null };
export const isDaily = (r: PayRate) => r.pay_type === "daily";
/** The person's rate in cents (per hour or per day), 0 when not set. */
export const rateCents = (r: PayRate) => (isDaily(r) ? Number(r.day_cents ?? 0) : Number(r.hourly_cents ?? 0));
const asRate = (r: number | PayRate): PayRate => (typeof r === "number" ? { pay_type: "hourly", hourly_cents: r } : r);

export type WeekSummary = {
  crewMemberId: string;
  byDay: Record<string, number>;
  hours: number;
  /** Days with at least one shift. */
  days: number;
  regular: number;
  overtime: number;
  /**
   * Cents. Hourly: regular x rate + overtime x 1.5 x rate. Daily: days x day rate
   * (overtime hours are still counted and shown). 0 when no rate is set.
   */
  pay: number;
  daily: boolean;
  open: TimeEntry | null;
};

/** One person's week from their shifts (already filtered to that week). */
export function summarizeWeek(crewMemberId: string, entries: TimeEntry[], rate: number | PayRate, now = new Date()): WeekSummary {
  const r = asRate(rate);
  const mine = entries.filter((e) => e.crew_member_id === crewMemberId);
  const byDay: Record<string, number> = {};
  for (const e of mine) byDay[entryDay(e)] = (byDay[entryDay(e)] ?? 0) + entryHours(e, now);
  const hours = Object.values(byDay).reduce((a, b) => a + b, 0);
  const days = Object.keys(byDay).length;
  const regular = Math.min(hours, OVERTIME_AFTER_HOURS);
  const overtime = Math.max(0, hours - OVERTIME_AFTER_HOURS);
  const daily = isDaily(r);
  const pay = daily
    ? days * Number(r.day_cents ?? 0)
    : Math.round(round2(regular) * r.hourly_cents + round2(overtime) * r.hourly_cents * 1.5);
  return { crewMemberId, byDay, hours, days, regular, overtime, pay, daily, open: mine.find((e) => !e.clock_out) ?? null };
}

/**
 * Labor cost of a job in cents. Hourly people: each shift on the job x their rate.
 * Daily people: their day rate for each day they worked on the job, split evenly
 * across the jobs they worked that day. `sameDays` holds everyone's shifts on those
 * days (all jobs), so the split is right; without it the job gets the whole day.
 */
export function jobLaborCents(entries: TimeEntry[], rates: Record<string, number | PayRate>, now = new Date(), sameDays: TimeEntry[] = entries): { hours: number; cents: number } {
  let hours = 0;
  let cents = 0;
  const dailyDays = new Set<string>();
  for (const e of entries) {
    const h = entryHours(e, now);
    hours += h;
    const r = asRate(rates[e.crew_member_id] ?? 0);
    if (isDaily(r)) dailyDays.add(`${e.crew_member_id}|${entryDay(e)}`);
    else cents += Math.round(h * r.hourly_cents);
  }
  for (const key of dailyDays) {
    const [who, day] = key.split("|");
    const jobsThatDay = new Set(sameDays.filter((e) => e.crew_member_id === who && entryDay(e) === day).map((e) => e.job_id ?? "none"));
    const r = asRate(rates[who]);
    cents += Math.round(Number(r.day_cents ?? 0) / Math.max(1, jobsThatDay.size));
  }
  return { hours, cents };
}

const csvCell = (v: string | number) => {
  const s = String(v);
  // Quote anything with commas, quotes or line breaks; stop spreadsheet formulas.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/**
 * Payroll file (CSV) that Gusto, QuickBooks Payroll or an accountant can read:
 * one row per shift, then one total row per person.
 */
export function payrollCsv(
  entries: TimeEntry[],
  people: ({ id: string; name: string } & PayRate)[],
  jobs: Record<string, string>,
  now = new Date(),
): string {
  const time = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", timeZone: BUSINESS_TIME_ZONE });
  const rows: (string | number)[][] = [["Employee", "Date", "Clock in", "Clock out", "Hours", "Job", "Hourly rate", "Regular hours (week)", "Overtime hours (week)", "Gross pay (week)", "Pay type", "Day rate", "Days worked (week)"]];
  for (const p of people) {
    const mine = entries.filter((e) => e.crew_member_id === p.id).sort((a, b) => a.clock_in.localeCompare(b.clock_in));
    if (!mine.length) continue;
    const daily = isDaily(p);
    const hourly = daily ? "" : (p.hourly_cents / 100).toFixed(2);
    const dayRate = daily ? (Number(p.day_cents ?? 0) / 100).toFixed(2) : "";
    for (const e of mine) {
      rows.push([p.name, entryDay(e), time(e.clock_in), e.clock_out ? time(e.clock_out) : "(open)", round2(entryHours(e, now)).toFixed(2),
        e.job_id ? jobs[e.job_id] ?? "" : "", hourly, "", "", "", daily ? "Daily" : "Hourly", dayRate, ""]);
    }
    const s = summarizeWeek(p.id, mine, p, now);
    rows.push([`${p.name} TOTAL`, "", "", "", round2(s.hours).toFixed(2), "", hourly,
      round2(s.regular).toFixed(2), round2(s.overtime).toFixed(2), (s.pay / 100).toFixed(2), daily ? "Daily" : "Hourly", dayRate, s.days]);
  }
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/** A rough location check: true when two points are within this many meters. */
export function withinMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }, meters: number): boolean {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h)) <= meters;
}

/** A New York wall-clock day and time ("2027-01-04", "08:00") as a UTC ISO instant (handles daylight saving). */
export function nyToIso(day: string, time: string): string {
  const guess = new Date(`${day}T${time}:00Z`);
  const offset = (d: Date) => {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: BUSINESS_TIME_ZONE, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(d).reduce<Record<string, string>>((a, p) => ((a[p.type] = p.value), a), {});
    const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
    return asUtc - d.getTime();
  };
  const first = new Date(guess.getTime() - offset(guess));
  return new Date(guess.getTime() - offset(first)).toISOString();
}

/** "08:00" in New York for an instant, for time inputs. */
export function nyTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: BUSINESS_TIME_ZONE });
}

// Dates shown to owners and customers. The server runs on UTC, so without a
// time zone a payment made at 9 PM in New York shows as the next day.

/** Pilot businesses are in the New York area. */
export const BUSINESS_TIME_ZONE = "America/New_York";

/** "17 dic 2026" / "December 17, 2026". Date-only values (YYYY-MM-DD) are shown as that calendar day. */
export function formatDay(iso: string, lang: "es" | "en", month: "short" | "long" = "short"): string {
  const dateOnly = iso.length === 10;
  const date = new Date(dateOnly ? `${iso}T12:00:00Z` : iso);
  return date.toLocaleDateString(lang === "es" ? "es-US" : "en-US", {
    month, day: "numeric", year: "numeric",
    timeZone: dateOnly ? "UTC" : BUSINESS_TIME_ZONE,
  });
}

/** "17 dic, 9:05 p.m." in the business's time zone. */
export function formatDayTime(iso: string, lang: "es" | "en"): string {
  return new Date(iso).toLocaleString(lang === "es" ? "es-US" : "en-US", {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: BUSINESS_TIME_ZONE,
  });
}

/** The moment a month starts in the business's time zone. `month` counts from 0 and may be below 0 or past 11. */
export function monthStart(year: number, month: number): Date {
  const day = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
  // New York is 5 hours behind UTC in winter and 4 in summer.
  const winter = new Date(`${day}T00:00:00-05:00`);
  const hour = Number(winter.toLocaleString("en-US", { timeZone: BUSINESS_TIME_ZONE, hour: "2-digit", hourCycle: "h23" }));
  return hour === 0 ? winter : new Date(`${day}T00:00:00-04:00`);
}

/** This year and month (from 0) in the business's time zone. */
export function businessMonth(now: Date = new Date()): { year: number; month: number } {
  const [year, month] = now.toLocaleDateString("en-CA", { timeZone: BUSINESS_TIME_ZONE }).split("-").map(Number);
  return { year, month: month - 1 };
}

/** How many calendar days ago this was in the business's time zone: 0 today, 1 yesterday. */
export function calendarDaysAgo(iso: string, now: Date = new Date()): number {
  const day = (d: Date) => Date.parse(d.toLocaleDateString("en-CA", { timeZone: BUSINESS_TIME_ZONE }));
  return Math.round((day(now) - day(new Date(iso))) / 86_400_000);
}

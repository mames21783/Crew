// Who the owner should get back to today: estimates with no answer and
// invoices still unpaid. Pure logic, so it can be tested without a database.

import { BUSINESS_TIME_ZONE } from "./dates.ts";

const DAY = 24 * 3600 * 1000;

/** Days to wait after sending (or the last nudge) before asking again. */
export const ESTIMATE_WAIT_DAYS = 3;
export const INVOICE_WAIT_DAYS = 5;
/** An estimate that runs out within this many days shows up even if recently sent. */
export const EXPIRING_DAYS = 2;

export type FollowupSource = {
  id: string;
  number: number;
  title: string;
  total_cents: number;
  public_token: string;
  sent_at: string | null;
  viewed_at: string | null;
  followup_at: string | null;
  created_at: string;
  /** Estimates only. */
  valid_until?: string | null;
  customers: { id: string; name: string; phone: string; email: string; language: "en" | "es" } | null;
};

export type Followup = {
  kind: "estimate" | "invoice";
  id: string;
  number: number;
  title: string;
  total_cents: number;
  public_token: string;
  customer: FollowupSource["customers"];
  /** Whole days since it was sent (or since the last nudge, if more recent). */
  daysWaiting: number;
  /** The customer opened the link at least once. */
  viewed: boolean;
  /** Days until the estimate runs out, when that's soon (0 = today). */
  expiresInDays: number | null;
  /** Bigger first: who is most worth a message today. */
  score: number;
};

function daysBetween(fromIso: string, now: Date) {
  return Math.floor((now.getTime() - new Date(fromIso).getTime()) / DAY);
}

/** Days from today until a YYYY-MM-DD date (as a calendar day). */
function daysUntil(date: string, now: Date) {
  // Counted in the business's time zone: an estimate good "until the 31st" lasts that whole evening.
  const today = now.toLocaleDateString("en-CA", { timeZone: BUSINESS_TIME_ZONE });
  return Math.round((Date.parse(date) - Date.parse(today)) / DAY);
}

function lastTouch(s: FollowupSource) {
  const times = [s.sent_at ?? s.created_at, s.followup_at].filter(Boolean) as string[];
  return times.reduce((a, b) => (new Date(a) > new Date(b) ? a : b));
}

/**
 * Estimates should be the ones already sent and not answered (status "sent");
 * invoices the ones still open. Returns what is due today, most important first.
 */
export function dueFollowups(estimates: FollowupSource[], invoices: FollowupSource[], now = new Date()): Followup[] {
  const out: Followup[] = [];

  for (const e of estimates) {
    const waited = daysBetween(lastTouch(e), now);
    const left = e.valid_until ? daysUntil(e.valid_until, now) : null;
    if (left !== null && left < 0) continue; // already ran out
    const expiring = left !== null && left <= EXPIRING_DAYS;
    const nudgedRecently = e.followup_at !== null && daysBetween(e.followup_at, now) < 1;
    if (waited < ESTIMATE_WAIT_DAYS && !(expiring && !nudgedRecently)) continue;
    out.push({
      kind: "estimate",
      id: e.id,
      number: e.number,
      title: e.title,
      total_cents: e.total_cents,
      public_token: e.public_token,
      customer: e.customers,
      daysWaiting: daysBetween(e.sent_at ?? e.created_at, now),
      viewed: e.viewed_at !== null,
      expiresInDays: expiring ? left : null,
      // A customer who looked is warm; one about to run out is urgent.
      score: e.total_cents / 100 + (e.viewed_at ? 2000 : 0) + (expiring ? 5000 : 0),
    });
  }

  for (const i of invoices) {
    const waited = daysBetween(lastTouch(i), now);
    if (waited < INVOICE_WAIT_DAYS) continue;
    out.push({
      kind: "invoice",
      id: i.id,
      number: i.number,
      title: i.title,
      total_cents: i.total_cents,
      public_token: i.public_token,
      customer: i.customers,
      daysWaiting: daysBetween(i.sent_at ?? i.created_at, now),
      viewed: i.viewed_at !== null,
      expiresInDays: null,
      // Money already earned comes first.
      score: 1e9 + i.total_cents / 100,
    });
  }

  return out.sort((a, b) => b.score - a.score);
}

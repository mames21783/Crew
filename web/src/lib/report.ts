// "Tu negocio": simple numbers an owner can read in 10 seconds.
// Pure logic, so it can be tested without a database.
import { businessMonth, monthStart } from "./dates.ts";

export type ReportPeriod = "month" | "last_month" | "year";

export type ReportEstimate = { status: string; total_cents: number; sent_at: string | null; responded_at: string | null; created_at: string };
export type ReportInvoice = {
  customer_id: string; status: string; total_cents: number; tax_cents: number; paid_at: string | null;
  paid_method: string | null; stripe_fee_cents: number | null; platform_fee_cents: number;
};
export type ReportCustomer = { id: string; source?: string; created_at: string };

export function periodRange(period: ReportPeriod, now = new Date()): { from: Date; to: Date } {
  // Months start at midnight in New York, not on the server's clock (UTC): a payment at
  // 9 PM on the 31st belongs to the month that's ending.
  const { year, month } = businessMonth(now);
  if (period === "year") return { from: monthStart(year, 0), to: monthStart(year + 1, 0) };
  if (period === "last_month") return { from: monthStart(year, month - 1), to: monthStart(year, month) };
  return { from: monthStart(year, month), to: monthStart(year, month + 1) };
}

const inRange = (iso: string | null, r: { from: Date; to: Date }) => {
  if (!iso) return false;
  const d = new Date(iso);
  return d >= r.from && d < r.to;
};

export function buildReport(
  data: { estimates: ReportEstimate[]; invoices: ReportInvoice[]; customers: ReportCustomer[] },
  period: ReportPeriod,
  now = new Date(),
) {
  const r = periodRange(period, now);

  // Money in
  const byMethod: Record<string, number> = {};
  let collected = 0;
  let taxCollected = 0;
  let fees = 0;
  let paymentsCount = 0;
  const paidByCustomer: Record<string, number> = {};
  let owed = 0;
  for (const i of data.invoices) {
    if (i.status === "open" || i.status === "processing") owed += i.total_cents;
    if (i.status !== "paid" || !inRange(i.paid_at, r)) continue;
    collected += i.total_cents;
    taxCollected += i.tax_cents;
    fees += (i.stripe_fee_cents ?? 0) + i.platform_fee_cents;
    paymentsCount += 1;
    const method = i.paid_method ?? "other";
    byMethod[method] = (byMethod[method] ?? 0) + i.total_cents;
    paidByCustomer[i.customer_id] = (paidByCustomer[i.customer_id] ?? 0) + i.total_cents;
  }

  // Estimates: sent in the period, and how many of those were won
  const sent = data.estimates.filter((e) => e.status !== "draft" && inRange(e.sent_at ?? e.created_at, r));
  const won = sent.filter((e) => e.status === "accepted");
  const lost = sent.filter((e) => e.status === "declined");
  const decided = won.length + lost.length;
  const wonCents = won.reduce((sum, e) => sum + e.total_cents, 0);

  // Where customers came from: new customers in the period, and money from each source
  const sources: Record<string, { customers: number; paid: number }> = {};
  for (const c of data.customers) {
    const key = c.source || "";
    const paid = paidByCustomer[c.id] ?? 0;
    const isNew = inRange(c.created_at, r);
    if (!isNew && paid === 0) continue;
    sources[key] ??= { customers: 0, paid: 0 };
    if (isNew) sources[key].customers += 1;
    sources[key].paid += paid;
  }

  return {
    range: r,
    collected,
    paymentsCount,
    byMethod: Object.entries(byMethod).sort((a, b) => b[1] - a[1]),
    taxCollected,
    fees,
    owed,
    estimatesSent: sent.length,
    estimatesWon: won.length,
    estimatesWaiting: sent.filter((e) => e.status === "sent").length,
    /** Won out of the ones the customer answered; null until there's an answer. */
    closeRate: decided > 0 ? won.length / decided : null,
    averageJob: won.length > 0 ? Math.round(wonCents / won.length) : null,
    sources: Object.entries(sources).sort((a, b) => b[1].paid - a[1].paid || b[1].customers - a[1].customers),
  };
}

export type Report = ReturnType<typeof buildReport>;

// One timeline per customer: estimates, invoices, payments and notes, newest first.
// Pure logic, so it can be tested without a database.

type EstimateLike = { id: string; number: number; title: string; status: string; total_cents: number; sent_at: string | null; responded_at: string | null; created_at: string };
type InvoiceLike = { id: string; number: number; title: string; status: string; total_cents: number; sent_at: string | null; paid_at: string | null; paid_method: string | null; created_at: string };
type NoteLike = { id: string; body: string; created_at: string };

export type HistoryEvent =
  | { type: "estimate_draft" | "estimate_sent" | "estimate_accepted" | "estimate_declined"; at: string; id: string; number: number; title: string; total_cents: number }
  | { type: "invoice"; at: string; id: string; number: number; title: string; total_cents: number; status: string }
  | { type: "paid"; at: string; id: string; number: number; total_cents: number; method: string | null }
  | { type: "note"; at: string; id: string; body: string };

export function customerHistory(estimates: EstimateLike[], invoices: InvoiceLike[], notes: NoteLike[]): HistoryEvent[] {
  const out: HistoryEvent[] = [];
  for (const e of estimates) {
    const base = { id: e.id, number: e.number, title: e.title, total_cents: e.total_cents };
    if (e.status === "draft") out.push({ type: "estimate_draft", at: e.created_at, ...base });
    else out.push({ type: "estimate_sent", at: e.sent_at ?? e.created_at, ...base });
    if ((e.status === "accepted" || e.status === "declined") && e.responded_at) {
      out.push({ type: e.status === "accepted" ? "estimate_accepted" : "estimate_declined", at: e.responded_at, ...base });
    }
  }
  for (const i of invoices) {
    out.push({ type: "invoice", at: i.sent_at ?? i.created_at, id: i.id, number: i.number, title: i.title, total_cents: i.total_cents, status: i.status });
    if (i.status === "paid" && i.paid_at) {
      out.push({ type: "paid", at: i.paid_at, id: i.id, number: i.number, total_cents: i.total_cents, method: i.paid_method });
    }
  }
  for (const n of notes) out.push({ type: "note", at: n.created_at, id: n.id, body: n.body });
  return out.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}

/** Money paid, money still owed, and jobs won for one customer. */
export function customerTotals(estimates: { status: string }[], invoices: { status: string; total_cents: number }[]) {
  let paid = 0;
  let owed = 0;
  for (const i of invoices) {
    if (i.status === "paid") paid += i.total_cents;
    else if (i.status === "open" || i.status === "processing") owed += i.total_cents;
  }
  return { paid, owed, jobs: estimates.filter((e) => e.status === "accepted").length };
}

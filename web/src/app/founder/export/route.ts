import { requireFounder } from "@/lib/founder";
import { loadSnapshot } from "@/lib/founder-data";
import { microsToCents } from "@/lib/costs";

/** Every owner as a spreadsheet (CSV), for Excel or Google Sheets. */
export async function GET() {
  const { db } = await requireFounder();
  if (!db) return new Response("SUPABASE_SECRET_KEY is not set", { status: 503 });
  const snap = await loadSnapshot(db, 1);
  const cols = [
    "business", "owner", "email", "phone", "trades", "language", "plan", "status", "price", "founding_number",
    "joined", "last_active", "customers", "estimates", "estimates_sent", "estimates_accepted", "accepted_total",
    "invoices", "collected", "collected_online", "cuadrix_fees", "cost_this_month", "cost_all_time", "payments_ready",
  ];
  const dollars = (cents: number) => (cents / 100).toFixed(2);
  // Quote every cell, and stop spreadsheet formulas from running (=, +, -, @).
  const cell = (v: unknown) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const lines = [cols.join(",")];
  for (const o of snap.owners) {
    lines.push(
      [
        o.name, o.owner_name, o.email, o.phone || o.login_phone, o.trades.join(" "), o.owner_language, o.plan, o.status,
        dollars(o.price_cents), o.founding_number, o.created_at.slice(0, 10), o.last_active_at?.slice(0, 10), o.customers,
        o.estimates, o.estimates_sent, o.estimates_accepted, dollars(o.accepted_cents), o.invoices, dollars(o.collected_cents),
        dollars(o.collected_online_cents), dollars(o.fees_cents), dollars(microsToCents(o.usage_month_micros)),
        dollars(microsToCents(o.usage_total_micros)), o.payments_ready ? "yes" : "no",
      ].map(cell).join(","),
    );
  }
  const date = new Date().toISOString().slice(0, 10);
  return new Response(lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="cuadrix-owners-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

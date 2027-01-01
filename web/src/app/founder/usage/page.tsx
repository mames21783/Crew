import Link from "next/link";
import { AI_PRICE_PER_MTOK, VOICE_PRICE_PER_MINUTE, microsToCents } from "@/lib/costs";
import { requireFounder } from "@/lib/founder";
import { timingText, type CallTiming } from "@/lib/call-timing";
import { BUSINESS_TIME_ZONE } from "@/lib/dates";
import { isPaying, loadSnapshot } from "@/lib/founder-data";
import { Bars, PlanBadge, Stat, monthLabel, usd, usdExact } from "../ui";

const KIND_LABEL: Record<string, { label: string; unit: string }> = {
  ai_draft: { label: "AI estimate drafts", unit: "tokens" },
  ai_translate: { label: "AI translations", unit: "tokens" },
  call: { label: "Translated phone calls", unit: "seconds" },
  ai_other: { label: "Other AI", unit: "tokens" },
  voice: { label: "Speech to text (Deepgram)", unit: "seconds" },
  tts: { label: "Read out loud (Deepgram)", unit: "characters" },
  sms: { label: "Text messages", unit: "messages" },
  whatsapp: { label: "WhatsApp", unit: "messages" },
  email: { label: "Email", unit: "emails" },
};

export default async function UsagePage() {
  const { db } = await requireFounder();
  if (!db) return null;
  const [snap, { data: calls }] = await Promise.all([
    loadSnapshot(db, 6),
    db.from("phone_calls").select("id, created_at, owner_timing, customer_timing, businesses (name)").eq("translated", true)
      .not("owner_answered_at", "is", null).order("created_at", { ascending: false }).limit(5),
  ]);
  const thisMonth = snap.months[snap.months.length - 1];
  const kinds = Object.entries(snap.usageByKindThisMonth).sort((a, b) => b[1].cents - a[1].cents);
  const users = snap.owners.filter((o) => o.usage_month_micros > 0);
  const top = [...users].sort((a, b) => b.usage_month_micros - a.usage_month_micros).slice(0, 25);
  const avg = users.length ? Math.round(thisMonth.usage_cents / users.length) : 0;
  const paying = snap.owners.filter(isPaying);
  const losing = paying.filter((o) => microsToCents(o.usage_month_micros) > o.price_cents);

  return (
    <main className="space-y-5">
      <section className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <Stat label="AI + voice this month" value={usd(thisMonth.usage_cents)} tone="warn" />
        <Stat label="Owners using it" value={String(users.length)} />
        <Stat label="Average per owner" value={usdExact(avg)} sub="among owners who used it" />
        <Stat label="Cost more than they pay" value={String(losing.length)} tone={losing.length ? "bad" : "good"} sub="paying owners, this month" />
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card">
          <h2 className="mb-2 font-bold">This month by service</h2>
          {kinds.length === 0 ? (
            <p className="text-sm text-muted">No usage logged yet this month.</p>
          ) : (
            <table className="f-table">
              <thead><tr><th>Service</th><th className="f-num">Uses</th><th className="f-num">Amount</th><th className="f-num">Cost</th></tr></thead>
              <tbody>
                {kinds.map(([kind, k]) => (
                  <tr key={kind}>
                    <td>{KIND_LABEL[kind]?.label ?? kind}</td>
                    <td className="f-num">{k.events.toLocaleString("en-US")}</td>
                    <td className="f-num">{Math.round(k.units).toLocaleString("en-US")} {KIND_LABEL[kind]?.unit ?? ""}</td>
                    <td className="f-num">{usdExact(k.cents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <section className="card">
          <h2 className="mb-2 font-bold">AI + voice cost by month</h2>
          <Bars items={snap.months.map((m) => ({ label: monthLabel(m.month), value: m.usage_cents }))} format={usd} />
        </section>
      </div>

      <section className="card overflow-x-auto">
        <h2 className="mb-2 font-bold">Who uses the most this month</h2>
        {top.length === 0 ? (
          <p className="text-sm text-muted">Nobody yet.</p>
        ) : (
          <table className="f-table">
            <thead><tr><th>Business</th><th>Plan</th><th className="f-num">Cost</th><th className="f-num">Pays</th><th className="f-num">Margin</th></tr></thead>
            <tbody>
              {top.map((o) => {
                const cost = microsToCents(o.usage_month_micros);
                const margin = o.price_cents - cost;
                return (
                  <tr key={o.id}>
                    <td><Link href={`/founder/owners/${o.id}`} className="font-semibold text-brand">{o.name}</Link></td>
                    <td><PlanBadge plan={o.plan} status={o.status} /></td>
                    <td className="f-num">{usdExact(cost)}</td>
                    <td className="f-num">{usd(o.price_cents)}</td>
                    <td className={`f-num font-semibold ${margin < 0 ? "text-red-700" : "text-brand"}`}>{usd(margin)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section className="card overflow-x-auto" data-testid="call-delay">
        <h2 className="mb-2 font-bold">Delay on the last translated calls</h2>
        {!calls?.length ? (
          <p className="text-sm text-muted">No translated calls yet.</p>
        ) : (
          <table className="f-table">
            <thead><tr><th>Call</th><th>Who talks</th><th>Notice they stopped</th><th>Translate</th><th>Start the voice</th></tr></thead>
            <tbody>
              {calls.flatMap((c) => {
                const owner = c.owner_timing as CallTiming;
                const customer = c.customer_timing as CallTiming;
                const business = Array.isArray(c.businesses) ? c.businesses[0] : c.businesses;
                const when = new Date(c.created_at).toLocaleString("en-US", { timeZone: BUSINESS_TIME_ZONE, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
                // The voice is measured by the side that hears it.
                return ([["Owner", owner, customer], ["Customer", customer, owner]] as const).map(([who, talks, hears]) => (
                  <tr key={`${c.id}-${who}`}>
                    <td>{who === "Owner" ? <>{when}<br /><span className="text-xs text-muted">{business?.name}</span></> : null}</td>
                    <td>{who}</td>
                    <td>{timingText(talks, "heard")}</td>
                    <td>{timingText(talks, "translated")}</td>
                    <td>{timingText(hears, "spoken")}</td>
                  </tr>
                ));
              })}
            </tbody>
          </table>
        )}
        <p className="mt-2 text-xs text-muted">Average of each step. Add the three to get the wait after someone stops talking. Only times are kept, never what was said.</p>
      </section>

      <p className="text-xs text-muted">
        Costs are estimated from each request at list prices: Claude Opus 5.5 ${AI_PRICE_PER_MTOK.input}/${AI_PRICE_PER_MTOK.output} per million tokens in/out
        (cache reads ${AI_PRICE_PER_MTOK.cacheRead}), Deepgram Nova-3 multilingual ${VOICE_PRICE_PER_MINUTE}/minute. Change them in
        <code> web/src/lib/costs.ts</code> if a price changes. Logging starts once 0007_founder.sql is run; earlier use isn&apos;t counted.
      </p>
    </main>
  );
}

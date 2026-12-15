import { PAID_PLANS, PLANS } from "@/config/plans";
import { requireFounder } from "@/lib/founder";
import { isPaying, loadSnapshot, monthKey, monthNet, mrr } from "@/lib/founder-data";
import { stripeTestMode } from "@/lib/stripe";
import { addExpense, deleteExpense } from "../actions";
import { Notice, Stat, monthLabel, usd, usdExact } from "../ui";

const CATEGORIES = ["hosting", "database", "ai", "voice", "texting", "email", "domains", "software", "marketing", "legal", "payroll", "contractors", "other"];

export default async function MoneyPage({ searchParams }: PageProps<"/founder/money">) {
  const { db } = await requireFounder();
  if (!db) return null;
  const params = await searchParams;
  const monthParam = typeof params.month === "string" && /^\d{4}-\d{2}$/.test(params.month) ? params.month : monthKey(new Date()).slice(0, 7);
  const [snap, expensesRes] = await Promise.all([
    loadSnapshot(db, 12),
    db.from("platform_expenses").select("id, category, vendor, amount_cents, note").eq("month", `${monthParam}-01`).order("created_at"),
  ]);
  const expenses = (expensesRes.data ?? []) as { id: string; category: string; vendor: string; amount_cents: number; note: string }[];
  const months = [...snap.months].reverse();
  const totals = snap.months.reduce(
    (t, m) => ({
      plan: t.plan + m.plan_revenue_cents,
      stripe: t.stripe + m.plan_stripe_fees_cents,
      fees: t.fees + m.card_fees_cents,
      usage: t.usage + m.usage_cents,
      expenses: t.expenses + m.expenses_cents,
      net: t.net + monthNet(m),
    }),
    { plan: 0, stripe: 0, fees: 0, usage: 0, expenses: 0, net: 0 },
  );
  const paying = snap.owners.filter(isPaying);
  const byPlan = PAID_PLANS.map((p) => {
    const owners = paying.filter((o) => o.plan === p);
    return { plan: p, count: owners.length, mrr: owners.reduce((s, o) => s + o.price_cents, 0) };
  });
  const lockedBelowList = paying.filter((o) => o.plan in PLANS && o.price_cents < PLANS[o.plan as keyof typeof PLANS].priceCents).length;

  return (
    <main className="space-y-5">
      <section className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <Stat label="MRR" value={usd(mrr(snap.owners))} sub={`${paying.length} paying owners`} tone="good" />
        <Stat label="Plan revenue (12 mo)" value={usd(totals.plan)} sub={`minus ~${usd(totals.stripe)} Stripe fees`} />
        <Stat label="Card fees (12 mo)" value={usd(totals.fees)} sub="Cuadrix 0.5%" tone="good" />
        <Stat label="Net (12 mo)" value={usd(totals.net)} tone={totals.net >= 0 ? "good" : "bad"} />
      </section>

      <section className="card">
        <h2 className="mb-2 font-bold">Monthly recurring revenue by plan</h2>
        <table className="f-table">
          <thead><tr><th>Plan</th><th className="f-num">List price</th><th className="f-num">Owners</th><th className="f-num">MRR</th></tr></thead>
          <tbody>
            {byPlan.map((r) => (
              <tr key={r.plan}>
                <td>{PLANS[r.plan].en}</td>
                <td className="f-num">{usd(PLANS[r.plan].priceCents)}</td>
                <td className="f-num">{r.count}</td>
                <td className="f-num">{usd(r.mrr)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {lockedBelowList > 0 && <p className="mt-2 text-xs text-muted">{lockedBelowList} owners pay a locked price below today&apos;s list price.</p>}
      </section>

      <section className="card overflow-x-auto">
        <h2 className="mb-1 font-bold">Profit and loss by month</h2>
        <p className="mb-2 text-xs text-muted">
          Plan revenue is what Stripe collected. Stripe&apos;s fee on plans is estimated at 2.9% + 30¢. Costs are the AI and voice use the app
          logs, plus the bills you enter below.
        </p>
        <table className="f-table">
          <thead>
            <tr>
              <th>Month</th>
              <th className="f-num">Plans</th>
              <th className="f-num">Stripe fee</th>
              <th className="f-num">Card fees</th>
              <th className="f-num">AI + voice</th>
              <th className="f-num">Bills</th>
              <th className="f-num">Net</th>
              <th className="f-num">Owners got paid</th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => {
              const net = monthNet(m);
              return (
                <tr key={m.month}>
                  <td><a href={`/founder/money?month=${m.month.slice(0, 7)}`} className="font-semibold text-brand">{monthLabel(m.month)}</a></td>
                  <td className="f-num">{usd(m.plan_revenue_cents)}</td>
                  <td className="f-num text-muted">−{usd(m.plan_stripe_fees_cents)}</td>
                  <td className="f-num">{usd(m.card_fees_cents)}</td>
                  <td className="f-num text-muted">−{usd(m.usage_cents)}</td>
                  <td className="f-num text-muted">−{usd(m.expenses_cents)}</td>
                  <td className={`f-num font-bold ${net < 0 ? "text-red-700" : "text-brand"}`}>{usd(net)}</td>
                  <td className="f-num text-muted">{usd(m.payments_volume_cents)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="card space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="flex-1 font-bold">Cuadrix&apos;s bills for {monthLabel(`${monthParam}-01`)}</h2>
          <form className="flex gap-2">
            <input type="month" name="month" defaultValue={monthParam} className="f-input w-auto" aria-label="Month" />
            <button className="f-btn-light">Show</button>
          </form>
        </div>
        {params.expense === "error" && <Notice tone="bad">Check the amount and category.</Notice>}
        <form action={addExpense} className="grid gap-2 md:grid-cols-[1fr_1fr_8rem_1fr_7rem_auto]">
          <input type="hidden" name="month" value={monthParam} />
          <select name="category" className="f-input" aria-label="Category" defaultValue="hosting">
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input name="vendor" maxLength={120} placeholder="Vendor (Vercel, Supabase…)" className="f-input" />
          <input name="amount" required inputMode="decimal" placeholder="$0.00" className="f-input" />
          <input name="note" maxLength={300} placeholder="Note" className="f-input" />
          <select name="repeat" className="f-input" aria-label="Repeat" defaultValue="1">
            <option value="1">Once</option>
            <option value="3">3 months</option>
            <option value="6">6 months</option>
            <option value="12">12 months</option>
          </select>
          <button className="f-btn">Add bill</button>
        </form>
        {expenses.length === 0 ? (
          <p className="text-sm text-muted">No bills entered for this month.</p>
        ) : (
          <table className="f-table">
            <tbody>
              {expenses.map((e) => (
                <tr key={e.id}>
                  <td>{e.category}</td>
                  <td>{e.vendor}</td>
                  <td className="w-full text-muted">{e.note}</td>
                  <td className="f-num">{usdExact(Number(e.amount_cents))}</td>
                  <td>
                    <form action={deleteExpense}>
                      <input type="hidden" name="$id" value={e.id} />
                      <input type="hidden" name="$month" value={monthParam} />
                      <button className="px-1 text-muted" aria-label="Delete bill">✕</button>
                    </form>
                  </td>
                </tr>
              ))}
              <tr>
                <td colSpan={3} className="font-bold">Total</td>
                <td className="f-num font-bold">{usdExact(expenses.reduce((s, e) => s + Number(e.amount_cents), 0))}</td>
                <td />
              </tr>
            </tbody>
          </table>
        )}
        <p className="text-xs text-muted">
          Don&apos;t enter Claude or Deepgram here if you want to avoid counting them twice: the app already logs those per owner (Costs tab).
          Enter them only if you want the real invoice instead.
        </p>
      </section>

      <p className="text-sm">
        <a href={stripeTestMode ? "https://dashboard.stripe.com/test/dashboard" : "https://dashboard.stripe.com/dashboard"} target="_blank" rel="noreferrer" className="font-semibold text-brand">
          Open Stripe dashboard ↗
        </a>
        {stripeTestMode && <span className="ml-2 text-xs text-amber-700">(test mode)</span>}
      </p>
    </main>
  );
}

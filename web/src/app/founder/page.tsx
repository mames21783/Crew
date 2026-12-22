import Link from "next/link";
import { requireFounder } from "@/lib/founder";
import { isPaying, loadSnapshot, monthNet, mrr } from "@/lib/founder-data";
import { getPlatformSettings } from "@/lib/billing";
import { Tasks } from "./Tasks";
import { deleteAccountForRequest } from "./actions";
import { Bars, Notice, PlanBadge, Stat, ago, daysAgoIso, monthLabel, usd } from "./ui";

export default async function FounderOverview() {
  const { db } = await requireFounder();
  if (!db) return null;
  const [snap, settings, activity, deletions] = await Promise.all([
    loadSnapshot(db, 6), getPlatformSettings(),
    // When each business last opened the app (0036). Empty before it's run.
    db.from("business_activity").select("business_id, last_seen_at").limit(5000),
    // "Delete my account" requests (0051). Empty before it's run.
    db.from("account_deletion_requests").select("id, business_name, role, email, phone, reason, requested_at").is("done_at", null).order("requested_at").limit(50),
  ]);
  const { owners, months } = snap;
  const thisMonth = months[months.length - 1];
  const lastMonth = months[months.length - 2];
  const weekAgo = daysAgoIso(7);
  const monthAgo = daysAgoIso(30);
  const dayAgo = daysAgoIso(1);
  const threeWeeksAgo = daysAgoIso(21);

  const paying = owners.filter(isPaying);
  const pastDue = owners.filter((o) => o.status === "past_due" || o.status === "unpaid");
  const newThisWeek = owners.filter((o) => o.created_at >= weekAgo).length;
  const active30 = owners.filter((o) => o.last_active_at && o.last_active_at >= monthAgo).length;
  const activated = owners.filter((o) => o.estimates_sent > 0).length;
  const foundingUsed = owners.filter((o) => o.founding_number).length;
  const stuck = snap.stuck.filter((u) => u.created_at < dayAgo);
  const paymentsHalfDone = owners.filter((o) => o.stripe_account_id && !o.payments_ready);
  const quiet = owners.filter((o) => isPaying(o) && (!o.last_active_at || o.last_active_at < threeWeeksAgo));
  // Anyone (pilot or paying) who hasn't opened the app in 5+ days. Also sent to your WhatsApp each morning.
  const seen = new Map((activity.data ?? []).map((a) => [a.business_id as string, a.last_seen_at as string]));
  const fiveDaysAgo = daysAgoIso(5);
  const quietNow = owners
    .filter((o) => seen.has(o.id) && seen.get(o.id)! < fiveDaysAgo)
    .map((o) => ({ ...o, seen: seen.get(o.id)! }))
    .sort((a, b) => a.seen.localeCompare(b.seen));
  const net = monthNet(thisMonth);
  const recent = [...owners].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 6);

  return (
    <main className="space-y-5">
      {!snap.ready.founder && (
        <Notice>
          Plans, support, costs and to-dos need the new setup file. In Supabase → SQL Editor, run <code>web/supabase/migrations/0007_founder.sql</code>
          {snap.ready.invoices ? "" : " (and 0006_invoices.sql first)"}.
        </Notice>
      )}

      <section className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <Stat label="Owners" value={String(owners.length)} sub={`+${newThisWeek} this week · ${active30} active (30d)`} href="/founder/owners" />
        <Stat label="Paying" value={String(paying.length)} sub={`${foundingUsed} of ${settings.founding_limit} founding spots`} href="/founder/owners?plan=paying" tone="good" />
        <Stat label="MRR" value={usd(mrr(owners))} sub={`${usd(mrr(owners) * 12)} a year`} tone="good" href="/founder/money" />
        <Stat label="Net this month" value={usd(net)} sub={`last month ${usd(monthNet(lastMonth))}`} tone={net >= 0 ? "good" : "bad"} href="/founder/money" />
        <Stat label="Owners got paid" value={usd(thisMonth.payments_volume_cents)} sub="this month, all methods" />
        <Stat label="Your card fees" value={usd(thisMonth.card_fees_cents)} sub="0.5% this month" tone="good" />
        <Stat label="AI + voice cost" value={usd(thisMonth.usage_cents)} sub="this month" tone="warn" href="/founder/usage" />
        <Stat label="Sent an estimate" value={`${owners.length ? Math.round((activated / owners.length) * 100) : 0}%`} sub={`${activated} of ${owners.length} owners`} />
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="card space-y-2">
          <h2 className="font-bold">Needs you</h2>
          <ul className="space-y-1.5 text-sm">
            {(deletions.data ?? []).map((d) => (
              <li key={d.id as string} className="rounded-lg bg-red-50 px-2.5 py-2" data-testid="founder-deletion">
                🗑️ <strong>{(d.business_name as string) || (d.email as string) || (d.phone as string)}</strong> ({d.role as string || "no business"}) asked to delete their account {ago(d.requested_at as string)}.
                Delete within 3 days, so the backup copies are gone within 30 (by {new Date(new Date(d.requested_at as string).getTime() + 3 * 86400000).toLocaleDateString("en-US", { month: "short", day: "numeric" })}).
                {d.reason ? <span className="block text-xs text-gray-600">&ldquo;{d.reason as string}&rdquo;</span> : null}
                <form action={deleteAccountForRequest} className="mt-1 flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={d.id as string} />
                  <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="sure" required /> I&apos;m sure (can&apos;t be undone)</label>
                  <button className="rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white">Delete now</button>
                </form>
              </li>
            ))}
            {snap.openTickets > 0 && (
              <li>💬 <Link href="/founder/support" className="font-semibold text-brand">{snap.openTickets} support message{snap.openTickets === 1 ? "" : "s"} waiting</Link></li>
            )}
            {pastDue.map((o) => (
              <li key={o.id}>💳 <Link href={`/founder/owners/${o.id}`} className="font-semibold text-red-700">{o.name}</Link>: plan payment failed</li>
            ))}
            {snap.overdueTasks > 0 && <li>⏰ {snap.overdueTasks} overdue to-do{snap.overdueTasks === 1 ? "" : "s"}</li>}
            {stuck.length > 0 && (
              <li>🚪 <Link href="/founder/owners#stuck" className="font-semibold text-brand">{stuck.length} signed in but never set up a business</Link></li>
            )}
            {paymentsHalfDone.length > 0 && (
              <li>🏦 <Link href="/founder/owners?filter=payments" className="font-semibold text-brand">{paymentsHalfDone.length} started Stripe setup but didn&apos;t finish</Link></li>
            )}
            {quiet.length > 0 && (
              <li>😴 <Link href="/founder/owners?filter=quiet" className="font-semibold text-brand">{quiet.length} paying owner{quiet.length === 1 ? "" : "s"} quiet for 3+ weeks</Link></li>
            )}
            {quietNow.map((o) => (
              <li key={`q-${o.id}`} data-testid="quiet-owner">😶 <Link href={`/founder/owners/${o.id}`} className="font-semibold text-brand">{o.name}</Link>: last opened the app {ago(o.seen)}</li>
            ))}
            {!settings.billing_open && <li>🔒 Paid plans are closed (free pilot). <Link href="/founder/settings" className="text-brand">Change</Link></li>}
            {snap.openTickets === 0 && pastDue.length === 0 && snap.overdueTasks === 0 && stuck.length === 0 && paymentsHalfDone.length === 0 && quiet.length === 0 && quietNow.length === 0 && (
              <li className="text-muted">All clear.</li>
            )}
          </ul>
        </div>
        <div className="card space-y-2">
          <h2 className="font-bold">To-do</h2>
          <Tasks db={db} back="/founder" />
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="card">
          <h2 className="mb-2 font-bold">New owners by month</h2>
          <Bars items={months.map((m) => ({ label: monthLabel(m.month), value: m.signups }))} format={(n) => String(n)} />
        </div>
        <div className="card">
          <h2 className="mb-2 font-bold">Net profit by month</h2>
          <Bars items={months.map((m) => ({ label: monthLabel(m.month), value: monthNet(m) }))} format={usd} />
        </div>
      </section>

      <section className="card">
        <div className="mb-1 flex items-baseline justify-between">
          <h2 className="font-bold">Newest owners</h2>
          <Link href="/founder/owners" className="text-sm font-semibold text-brand">All owners →</Link>
        </div>
        {recent.length === 0 ? (
          <p className="text-sm text-muted">No owners yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {recent.map((o) => (
              <li key={o.id}>
                <Link href={`/founder/owners/${o.id}`} className="flex items-center gap-2 py-2 active:bg-gray-50">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{o.name}</span>
                    <span className="block truncate text-xs text-muted">{o.owner_name || o.email || "—"} · joined {ago(o.created_at)} · {o.estimates} estimates</span>
                  </span>
                  <PlanBadge plan={o.plan} status={o.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

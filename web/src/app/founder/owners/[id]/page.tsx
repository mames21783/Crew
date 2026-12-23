import Link from "next/link";
import { notFound } from "next/navigation";
import { PAID_PLANS, PLANS } from "@/config/plans";
import { requireFounder } from "@/lib/founder";
import { loadSnapshot } from "@/lib/founder-data";
import { microsToCents } from "@/lib/costs";
import { stripeTestMode } from "@/lib/stripe";
import { addOwnerNote, deleteOwnerNote, replyToTicket, setComp, unpauseOwner } from "../../actions";
import { safetyState } from "@/lib/safety";
import { Tasks } from "../../Tasks";
import { Notice, PlanBadge, Stat, ago, dateTime, shortDate, usd } from "../../ui";

const STRIPE = stripeTestMode ? "https://dashboard.stripe.com/test" : "https://dashboard.stripe.com";

export default async function OwnerDetail({ params, searchParams }: PageProps<"/founder/owners/[id]">) {
  const { db } = await requireFounder();
  if (!db) return null;
  const { id } = await params;
  const { comp } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [snap, notesRes, ticketsRes, estimatesRes, subRes, visitsRes, agreementRes, switchRes] = await Promise.all([
    loadSnapshot(db, 1),
    db.from("founder_notes").select("id, body, created_at").eq("business_id", id).order("created_at", { ascending: false }).limit(100),
    db.from("support_tickets").select("id, body, status, reply, created_at, replied_at").eq("business_id", id).order("created_at", { ascending: false }).limit(30),
    db.from("estimates").select("id, number, title, status, total_cents, created_at").eq("business_id", id).order("created_at", { ascending: false }).limit(10),
    db.from("subscriptions").select("current_period_end, cancel_at_period_end, started_at, stripe_subscription_id").eq("business_id", id).maybeSingle(),
    db.from("support_access_log").select("id, path, created_at").eq("business_id", id).order("created_at", { ascending: false }).limit(15),
    db.from("cuadrix_agreements").select("id, status, owner_signed_at").eq("business_id", id).neq("status", "void").maybeSingle(),
    db.from("switch_offers").select("from_app, customers_imported, created_at").eq("business_id", id).maybeSingle(),
  ]);
  const safety = await safetyState(db, id);
  const switched = switchRes.data as { from_app: string; customers_imported: number; created_at: string } | null;
  const agreement = agreementRes.data as { id: string; status: string; owner_signed_at: string } | null;
  const o = snap.owners.find((x) => x.id === id);
  if (!o) notFound();
  const notes = (notesRes.data ?? []) as { id: string; body: string; created_at: string }[];
  const tickets = (ticketsRes.data ?? []) as { id: string; body: string; status: string; reply: string; created_at: string; replied_at: string | null }[];
  const estimates = (estimatesRes.data ?? []) as { id: string; number: number; title: string; status: string; total_cents: number; created_at: string }[];
  const sub = subRes.data as { current_period_end: string | null; cancel_at_period_end: boolean; started_at: string | null; stripe_subscription_id: string | null } | null;
  const visits = (visitsRes.data ?? []) as { id: number; path: string; created_at: string }[];
  const phone = o.phone || o.login_phone || "";
  const digits = phone.replace(/\D/g, "");
  const wa = digits.length === 10 ? `1${digits}` : digits;
  const payingStripe = Boolean(sub?.stripe_subscription_id) && ["active", "trialing", "past_due"].includes(o.status);
  const costMonth = microsToCents(o.usage_month_micros);
  const margin = o.price_cents - costMonth;

  return (
    <main className="space-y-4">
      <Link href="/founder/owners" className="text-sm font-semibold text-brand">← All owners</Link>
      {safety === "paused" && (
        <form action={unpauseOwner} data-testid="safety-paused" className="flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900 md:flex-row md:items-center">
          <input type="hidden" name="$business" value={id} />
          <p className="flex-1"><b>⚠️ Paused by the safety ceiling.</b> AI, voice and WhatsApp stopped on their own for this owner (see the note below). If this is a real owner and not a bot or stolen login, unpause for 24 hours.</p>
          <button className="f-btn">Unpause</button>
        </form>
      )}
      <header className="flex flex-col gap-3 md:flex-row md:items-start">
        <div className="min-w-0 md:flex-1">
          <h2 className="text-2xl font-extrabold tracking-tight break-words">{o.name}</h2>
          <p className="text-sm text-muted break-words">
            {[o.owner_name, o.email, phone].filter(Boolean).join(" · ")} · {o.trades.join(", ") || "no trades"} · speaks {o.owner_language === "es" ? "Spanish" : "English"}
          </p>
          <p className="text-xs text-muted">Joined {shortDate(o.created_at)} · last signed in {ago(o.last_sign_in_at)} · last active {ago(o.last_active_at)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {phone && <a href={`tel:${phone}`} className="f-btn-light">📞 Call</a>}
          {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="f-btn-light">WhatsApp</a>}
          {o.email && <a href={`mailto:${o.email}`} className="f-btn-light">✉️ Email</a>}
        </div>
      </header>

      {!agreementRes.error && (
        <p className="text-sm">
          📝 Pilot agreement:{" "}
          {agreement ? (
            <Link href={`/founder/agreements/${agreement.id}`} className="font-semibold text-brand">
              {agreement.status === "complete" ? "signed by both" : `they signed ${shortDate(agreement.owner_signed_at)}, your turn to counter-sign`} →
            </Link>
          ) : (
            <span className="font-semibold text-amber-700">not signed yet (they sign in Ajustes → Acuerdo con Cuadrix)</span>
          )}
        </p>
      )}

      <section className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <Stat label="Customers" value={String(o.customers)} />
        <Stat label="Estimates sent" value={`${o.estimates_sent}`} sub={`${o.estimates_accepted} accepted · ${usd(o.accepted_cents)}`} />
        <Stat label="Collected" value={usd(o.collected_cents)} sub={`${usd(o.collected_online_cents)} online · ${o.invoices} invoices`} />
        <Stat label="Your card fees" value={usd(o.fees_cents)} sub="all time" tone="good" />
        <Stat label="AI + voice cost" value={usd(costMonth)} sub={`this month · ${usd(microsToCents(o.usage_total_micros))} all time`} tone="warn" />
        <Stat label="Margin this month" value={usd(margin)} sub="plan price − cost" tone={margin >= 0 ? "good" : "bad"} />
      </section>

      <section className="card space-y-2 border-2 border-ink">
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          <div className="min-w-0 md:flex-1">
            <h3 className="font-bold">🛠️ Admin mode</h3>
            <p className="text-xs text-muted">
              Opens their app as they see it. You can change trades, prices, customers and draft estimates. Money, bank, plan and their
              personal details stay locked, and nothing can be sent to their customers. Every screen and change is logged, and they see the
              list in Ajustes → Ayuda. Turns off after 4 hours, or tap Exit.
            </p>
          </div>
          <form action={`/founder/view/${o.id}`} method="post">
            <button className="f-btn">Open their app</button>
          </form>
        </div>
        {visitsRes.error ? (
          <p className="text-xs text-amber-700">Run 0009_support_access.sql in Supabase to turn on admin mode logging.</p>
        ) : visits.length > 0 && (
          <ul className="divide-y divide-line border-t border-line text-xs">
            {visits.map((v) => (
              <li key={v.id} className="flex gap-2 py-1">
                <span className="shrink-0 text-muted">{dateTime(v.created_at)}</span>
                <span className="min-w-0 break-words">{v.path}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card space-y-2">
          <h3 className="font-bold">Plan</h3>
          <p className="flex flex-wrap items-center gap-2">
            <PlanBadge plan={o.plan} status={o.status} />
            {o.price_cents > 0 && <span className="text-sm">{usd(o.price_cents)}/mo</span>}
            {o.founding_number && <span className="text-sm font-semibold text-brand-dark">⭐ Founding member #{o.founding_number}</span>}
          </p>
          {switched && (
            <p className="text-xs font-semibold text-brand-dark">
              🎁 Switched from {switched.from_app} ({switched.customers_imported} customers, {shortDate(switched.created_at)}): first 2 months free
            </p>
          )}
          {sub?.started_at && <p className="text-xs text-muted">Paying since {shortDate(sub.started_at)}</p>}
          {sub?.current_period_end && payingStripe && (
            <p className="text-xs text-muted">{sub.cancel_at_period_end ? "Cancels" : "Renews"} {shortDate(sub.current_period_end)}</p>
          )}
          <div className="flex flex-wrap gap-2 text-sm">
            {o.stripe_customer_id && (
              <a href={`${STRIPE}/customers/${o.stripe_customer_id}`} target="_blank" rel="noreferrer" className="font-semibold text-brand">Plan billing in Stripe ↗</a>
            )}
            {o.stripe_account_id && (
              <a href={`${STRIPE}/connect/accounts/${o.stripe_account_id}`} target="_blank" rel="noreferrer" className="font-semibold text-brand">
                Their Stripe account ({o.payments_ready ? "ready" : "not finished"}) ↗
              </a>
            )}
          </div>
          {comp === "paying" && <Notice tone="bad">They pay through Stripe. Cancel or change it in Stripe first.</Notice>}
          {!payingStripe && (
            <form action={setComp} className="flex flex-wrap items-center gap-2 border-t border-line pt-2">
              <input type="hidden" name="$business" value={o.id} />
              <label className="text-sm text-muted" htmlFor="comp-plan">Give a free plan:</label>
              <select id="comp-plan" name="plan" defaultValue={o.status === "comped" ? o.plan : "cuadrilla"} className="f-input w-auto">
                {PAID_PLANS.map((p) => <option key={p} value={p}>{PLANS[p].en} (free)</option>)}
                <option value="pilot">Back to pilot</option>
              </select>
              <button className="f-btn">Save</button>
            </form>
          )}
        </section>

        <section className="card space-y-2">
          <h3 className="font-bold">Your notes</h3>
          <form action={addOwnerNote} className="space-y-2">
            <input type="hidden" name="$business" value={o.id} />
            <textarea name="body" required rows={2} maxLength={4000} placeholder="Called Dec 15, wants Spanish invoices…" className="f-input" />
            <button className="f-btn">Save note</button>
          </form>
          <ul className="divide-y divide-line">
            {notes.map((n) => (
              <li key={n.id} className="flex gap-2 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="whitespace-pre-wrap">{n.body}</p>
                  <p className="text-xs text-muted">{dateTime(n.created_at)}</p>
                </div>
                <form action={deleteOwnerNote}>
                  <input type="hidden" name="$id" value={n.id} />
                  <input type="hidden" name="$business" value={o.id} />
                  <button className="px-1 text-muted" aria-label="Delete note">✕</button>
                </form>
              </li>
            ))}
          </ul>
        </section>

        <section className="card space-y-2">
          <h3 className="font-bold">To-dos for this owner</h3>
          <Tasks db={db} businessId={o.id} back={`/founder/owners/${o.id}`} />
        </section>

        <section className="card space-y-2">
          <h3 className="font-bold">Support messages</h3>
          {tickets.length === 0 ? (
            <p className="text-sm text-muted">None yet.</p>
          ) : (
            <ul className="space-y-3">
              {tickets.map((t) => (
                <li key={t.id} className="space-y-1 border-b border-line pb-2 text-sm">
                  <p className="text-xs text-muted">{dateTime(t.created_at)} · {t.status}</p>
                  <p className="whitespace-pre-wrap">{t.body}</p>
                  {t.reply ? (
                    <p className="rounded-lg bg-brand-light p-2 whitespace-pre-wrap">↳ {t.reply}</p>
                  ) : (
                    <form action={replyToTicket} className="space-y-1">
                      <input type="hidden" name="$id" value={t.id} />
                      <textarea name="reply" required rows={2} className="f-input" placeholder={o.owner_language === "es" ? "Respuesta en español…" : "Reply…"} />
                      <button className="f-btn">Reply</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <h3 className="mb-1 font-bold">Latest estimates</h3>
        {estimates.length === 0 ? (
          <p className="text-sm text-muted">No estimates yet.</p>
        ) : (
          <div className="overflow-x-auto">
          <table className="f-table">
            <tbody>
              {estimates.map((e) => (
                <tr key={e.id}>
                  <td>#{e.number}</td>
                  <td className="w-full">{e.title || "—"}</td>
                  <td>{e.status}</td>
                  <td className="f-num">{usd(Number(e.total_cents))}</td>
                  <td className="f-num">{shortDate(e.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </section>
    </main>
  );
}

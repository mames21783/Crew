import { SupportLocked } from "../SupportLocked";
import { getT } from "@/lib/i18n";
import { FEATURE_GROUPS } from "@/config/features";
import { PAID_PLANS, PLANS, planName } from "@/config/plans";
import { requireBusiness } from "@/lib/data";
import { billingConfigured, confirmCheckout, getPlatformSettings, getSubscription } from "@/lib/billing";
import { formatMoney } from "@/lib/money";
import { stripeTestMode } from "@/lib/stripe";
import { PageHeader } from "@/components/PageHeader";
import { formatDay } from "@/lib/dates";
import { referredFirstMonthFree } from "@/lib/referrals";
import { switchOfferFor } from "@/lib/switch-offer";
import { headers } from "next/headers";
import { isStoreAppAgent } from "@/lib/store-app";

export default async function PlanPage({ searchParams }: PageProps<"/plan">) {
  const { business, role } = await requireBusiness();
  if (role === "support") return <SupportLocked what="The plan" />;
  const { t, lang } = await getT();
  const params = await searchParams;
  const billing = typeof params.billing === "string" ? params.billing : "";
  const sessionId = typeof params.session === "string" ? params.session : "";
  if (billing === "done" && sessionId) await confirmCheckout(sessionId, business.id);

  const [sub, settings, freeMonth, switchedFrom] = await Promise.all([getSubscription(business.id), getPlatformSettings(), referredFirstMonthFree(business.id), switchOfferFor(business.id)]);
  const isOwner = role === "owner";
  // Apple and Google take no cut because the store app sells nothing: no prices,
  // no buy or manage buttons there. Owners handle their plan at cuadrix.app.
  const storeApp = isStoreAppAgent((await headers()).get("user-agent"));
  const status = sub?.status ?? "pilot";
  const paying = ["active", "trialing", "past_due"].includes(status);
  const comped = status === "comped";
  const currentPlan = paying || comped ? sub!.plan : "pilot";
  const canBuy = billingConfigured && settings.billing_open && sub !== undefined && isOwner && !comped;
  const date = (iso: string | null | undefined) =>
    iso ? formatDay(iso, lang, "long") : "";
  const money = (cents: number) => formatMoney(cents, lang).replace(/\.00$/, "");

  const notice =
    billing === "done" ? t.planBillingDone
    : billing === "changed" ? t.planBillingChanged
    : billing === "owner-only" ? t.planOwnerOnly
    : billing === "error" || billing === "not-configured" ? t.planBillingError
    : billing === "closed" ? t.planClosed
    : billing === "demo" ? t.demoNotHere
    : "";

  return (
    <main className="pb-6">
      <PageHeader title={t.myPlan} backHref="/home" backLabel={t.back} />
      <div className="space-y-4 px-4">
        {notice && (
          <p role="status" className={`rounded-xl px-4 py-3 text-sm font-medium ${billing === "done" || billing === "changed" ? "bg-brand-light text-brand-dark" : "bg-amber-50 text-amber-800"}`}>
            {notice}
          </p>
        )}

        <section className="card">
          <p className="text-xs font-semibold tracking-wide text-muted uppercase">{t.planCurrent}</p>
          <p className="mt-1 text-xl font-extrabold">
            {planName(currentPlan, lang)}
            {!storeApp && paying && sub && sub.price_cents > 0 && <span className="text-base font-semibold text-muted"> · {money(sub.price_cents)}{t.planPerMonth}</span>}
          </p>
          {currentPlan === "pilot" && <p className="mt-1 text-sm text-gray-700">{t.planPilot}</p>}
          {comped && <p className="mt-1 text-sm text-gray-700">{t.planComped}</p>}
          {sub?.founding_number && <p className="mt-2 text-sm font-semibold text-brand-dark">⭐ {t.planFounding.replace("{n}", String(sub.founding_number))}</p>}
          {status === "past_due" && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{t.planPastDue}</p>}
          {paying && sub?.current_period_end && (
            <p className="mt-1 text-sm text-muted">
              {(sub.cancel_at_period_end ? t.planEnds : t.planRenews).replace("{date}", date(sub.current_period_end))}
            </p>
          )}
          {storeApp && <p className="mt-2 text-sm text-muted" data-testid="plan-store-app">{t.planInStoreApp}</p>}
          {!storeApp && isOwner && billingConfigured && sub?.stripe_customer_id && (
            <form action="/plan/portal" method="post" className="mt-3">
              <button className="btn-secondary">{t.planManage}</button>
            </form>
          )}
        </section>

        {!comped && !storeApp && (
          <>
            {!(billingConfigured && settings.billing_open) && currentPlan === "pilot" && (
              <p className="rounded-2xl bg-brand-light p-3.5 text-sm font-medium text-brand-dark">{t.planClosed}</p>
            )}
            {!sub?.founding_number && <p className="text-sm font-semibold text-brand-dark">⭐ {t.planFoundingOffer}</p>}
            {switchedFrom && !paying ? (
              <p className="rounded-2xl bg-brand-light p-3.5 text-sm font-semibold text-brand-dark" data-testid="plan-switch-offer">🎁 {t.planSwitchFree.replace("{app}", switchedFrom)}</p>
            ) : freeMonth && !paying && <p className="rounded-2xl bg-brand-light p-3.5 text-sm font-semibold text-brand-dark">🎁 {t.planReferredFree}</p>}
            <div className="space-y-2.5">
              {PAID_PLANS.map((key) => {
                const p = PLANS[key];
                const isCurrent = paying && currentPlan === key;
                return (
                  <section key={key} className={`card ${isCurrent ? "border-2 border-brand" : ""}`}>
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="text-[17px] font-bold">{p[lang]}</h2>
                      <p className="text-lg font-extrabold">
                        {money(p.priceCents)}
                        <span className="text-sm font-semibold text-muted">{t.planPerMonth}</span>
                      </p>
                    </div>
                    <p className="text-sm text-gray-700">{lang === "es" ? p.forEs : p.forEn}</p>
                    <p className="text-xs text-muted">
                      {p.users} {p.users === 1 ? t.planUser : t.planUsers}
                    </p>
                    {isCurrent ? (
                      <p className="mt-2 text-sm font-bold text-brand">✓ {t.planCurrent}</p>
                    ) : canBuy ? (
                      <form action="/plan/checkout" method="post" className="mt-3">
                        <input type="hidden" name="plan" value={key} />
                        <button className={paying ? "btn-secondary" : "btn-primary"}>{paying ? t.planSwitch : t.planChoose}</button>
                      </form>
                    ) : null}
                  </section>
                );
              })}
            </div>
            <p className="text-xs text-muted">{t.planNoFees}</p>
            {canBuy && stripeTestMode && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">{t.testMode}</p>}
            {!isOwner && <p className="text-xs text-muted">{t.planOwnerOnly}</p>}
          </>
        )}

        <h2 className="section-title">{t.planTitle}</h2>
        <p className="rounded-2xl bg-brand-light p-3.5 text-sm font-medium text-brand-dark">{t.planIntro}</p>
        {FEATURE_GROUPS.map((group) => (
          <section key={group.en} className="card">
            <h2 className="mb-1 text-[17px] font-bold">{group[lang]}</h2>
            <ul className="divide-y divide-line">
              {group.items.map((item) => (
                <li key={item.en} className="flex items-start gap-3 py-2.5">
                  <span className="text-xl leading-6" aria-hidden="true">{item.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{item[lang]}</span>
                    <span className="block text-xs text-muted">{lang === "es" ? item.whyEs : item.whyEn}</span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${item.ready ? "bg-brand-light text-brand-dark" : "bg-accent-light text-amber-800"}`}>
                    {item.ready ? t.planReady : t.planSoon}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}

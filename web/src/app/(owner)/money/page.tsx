import { SupportLocked } from "../SupportLocked";
import { getPaymentSetup, invoiceStats, listInvoices, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { paymentsConfigured, stripeTestMode } from "@/lib/stripe";
import { refreshAccount } from "@/lib/payments";
import { friendlyTodos } from "@/lib/stripe-todo";
import { isDemoViewer } from "@/lib/demo-server";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { ChevronRightIcon } from "@/components/Icons";
import { InvoiceList } from "./InvoiceList";
import { InvoiceTable } from "./InvoiceTable";

const STRIPE_DASHBOARD = "https://dashboard.stripe.com/";

export default async function MoneyPage({ searchParams }: PageProps<"/money">) {
  const { role } = await requireBusiness();
  if (role === "support") return <SupportLocked what="Cobros" />;
  const demo = await isDemoViewer();
  const { t, lang } = await getT();
  const query = await searchParams;
  const problem = query.stripe;
  const detail = problem === "error" && typeof query.detail === "string" ? query.detail.slice(0, 300) : null;
  const [initialSetup, invoices] = await Promise.all([getPaymentSetup(), listInvoices()]);
  let setup = initialSetup;
  let todo: string[] = [];
  let checkError: string | null = null;

  // Coming back from Stripe (or still waiting on it): ask Stripe for the latest.
  if (paymentsConfigured && setup && !(setup.charges_enabled && setup.bank_enabled)) {
    const status = await refreshAccount(setup.stripe_account_id);
    if (!status.ok) {
      checkError = status.error;
    } else {
      const { todo: needed, ok: _ok, ...rest } = status;
      void _ok;
      setup = { ...setup, ...rest };
      todo = friendlyTodos(needed, lang);
    }
  }

  const stats = invoiceStats(invoices);
  const isOwner = role === "owner";
  const connectForm = (label: string) =>
    isOwner ? (
      <form action="/money/connect" method="post" className="mt-3">
        <button className="btn-primary">{label}</button>
      </form>
    ) : (
      <p className="mt-2 text-sm text-muted">{t.connectOwnerOnly}</p>
    );

  let paymentsCard: React.ReactNode;
  if (setup === undefined) {
    paymentsCard = <p className="text-sm text-amber-800">{t.connectNeedsFile}</p>;
  } else if (!paymentsConfigured && !demo) {
    paymentsCard = <p className="text-sm text-muted">{t.connectNotConfigured}</p>;
  } else if (!setup) {
    paymentsCard = (
      <>
        <p className="text-[17px] font-bold">💳 {t.connectTitle}</p>
        <p className="mt-1 text-sm text-gray-700">{t.connectBody}</p>
        <p className="mt-2 text-xs text-muted">{t.connectFees}</p>
        {connectForm(t.connectButton)}
      </>
    );
  } else if (!setup.charges_enabled) {
    paymentsCard = setup.details_submitted ? (
      <p className="text-sm text-gray-700">⏳ {t.connectReview}</p>
    ) : (
      <>
        <p className="text-sm font-semibold text-gray-800">{t.connectFinish}</p>
        {todo.length > 0 && (
          <>
            <p className="mt-2 text-xs font-semibold text-muted">{t.stripeStillNeeds}</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-gray-700">
              {todo.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </>
        )}
        {checkError && <p className="mt-2 text-xs break-words text-red-600">Stripe: {checkError}</p>}
        {connectForm(t.connectFinishButton)}
      </>
    );
  } else {
    paymentsCard = (
      <>
        <p className="font-semibold text-brand-dark">✓ {setup.bank_enabled ? t.connectReadyBank : t.connectReady}</p>
        <p className="mt-1 text-xs text-muted">{t.connectFees}</p>
        {!demo && <a href={STRIPE_DASHBOARD} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-semibold text-brand">
          {t.stripeDashboard} ↗
        </a>}
      </>
    );
  }

  return (
    <main className="pb-6">
      <PageHeader title={t.moneyTitle} />
      <div className="px-4">
        <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-4">
        <div className="lg:mt-3">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-[14px] border border-line bg-white p-2.5">
            <p className="text-[19px] font-extrabold tracking-tight text-amber-700">{formatMoney(stats.owed, lang).replace(/\.00$/, "")}</p>
            <p className="text-[11.5px] font-semibold text-muted">{t.owed}</p>
          </div>
          <div className="rounded-[14px] border border-line bg-white p-2.5">
            <p className="text-[19px] font-extrabold tracking-tight text-brand">{formatMoney(stats.collectedThisMonth, lang).replace(/\.00$/, "")}</p>
            <p className="text-[11.5px] font-semibold text-muted">{t.collectedMonth}</p>
          </div>
        </div>

        <Link href="/report" className="mt-2 flex items-center gap-2 rounded-[14px] border border-line bg-white px-3 py-2.5 text-sm font-semibold active:bg-gray-50">
          <span aria-hidden="true">📊</span>
          <span className="flex-1">{t.reportLink}</span>
          <ChevronRightIcon className="h-4 w-4 text-gray-400" />
        </Link>
        <Link href="/expenses" data-testid="money-expenses" className="mt-2 flex items-center gap-2 rounded-[14px] border border-line bg-white px-3 py-2.5 text-sm font-semibold active:bg-gray-50">
          <span aria-hidden="true">🧾</span>
          <span className="flex-1">{t.expensesLink}</span>
          <ChevronRightIcon className="h-4 w-4 text-gray-400" />
        </Link>
        <Link href="/settings/export" data-testid="money-export" className="mt-2 flex items-center gap-2 rounded-[14px] border border-line bg-white px-3 py-2.5 text-sm font-semibold active:bg-gray-50">
          <span aria-hidden="true">📤</span>
          <span className="flex-1">{t.qbTitle}</span>
          <ChevronRightIcon className="h-4 w-4 text-gray-400" />
        </Link>
        </div>
        <div>

        {problem === "demo" && (
          <p role="status" className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">🧪 {t.demoNotHere}</p>
        )}
        {(problem === "error" || problem === "not-configured" || problem === "owner-only") && (
          <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {problem === "owner-only" ? t.connectOwnerOnly : problem === "not-configured" ? t.connectNotConfigured : t.connectError}
            {detail && <span className="mt-1 block text-xs font-normal break-words text-red-600">Stripe: {detail}</span>}
          </p>
        )}

        <section className="card mt-3">{paymentsCard}</section>
        {!demo && paymentsConfigured && stripeTestMode && setup && (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">{t.testMode}</p>
        )}
        </div>
        </div>

        <h2 className="section-title">{t.invoices}</h2>
        {invoices.length > 0 ? (
          <>
            <div className="lg:hidden"><InvoiceList invoices={invoices} t={t} lang={lang} /></div>
            <div className="hidden lg:block"><InvoiceTable invoices={invoices} t={t} lang={lang} /></div>
          </>
        ) : (
          <div className="card text-center">
            <p className="font-semibold">{t.noInvoices}</p>
            <p className="mt-1 text-sm text-muted">{t.noInvoicesSub}</p>
          </div>
        )}
      </div>
    </main>
  );
}

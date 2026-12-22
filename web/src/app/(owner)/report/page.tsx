import Link from "next/link";
import { reportData, requireBusiness } from "@/lib/data";
import { SupportLocked } from "../SupportLocked";
import { getT } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { buildReport, periodRange, type ReportPeriod } from "@/lib/report";
import { fill, type Dict } from "@/lib/dictionary";
import type { CustomerSource } from "@/config/sources";
import { PageHeader } from "@/components/PageHeader";
import { JobProfit } from "./JobProfit";

const PERIODS: ReportPeriod[] = ["month", "last_month", "year"];

function methodLabel(method: string, t: Dict) {
  const labels: Record<string, string> = {
    card: t.methodCard, bank: t.methodBank, cash: t.methodCash, check: t.methodCheck,
    zelle: t.methodZelle, venmo: t.methodVenmo, other: t.methodOther,
  };
  const label = labels[method] ?? method;
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export default async function ReportPage({ searchParams }: PageProps<"/report">) {
  const { role } = await requireBusiness();
  if (role === "support") return <SupportLocked what="Tu negocio" />;
  const { t, lang } = await getT();
  const query = await searchParams;
  const period: ReportPeriod = PERIODS.includes(query.p as ReportPeriod) ? (query.p as ReportPeriod) : "month";
  // Load from the earliest date any period needs, so switching is cheap to reason about.
  const since = new Date(Math.min(periodRange("year").from.getTime(), periodRange("last_month").from.getTime()));
  const report = buildReport(await reportData(since), period);
  const money = (cents: number) => formatMoney(cents, lang).replace(/\.00$/, "");
  const label = { month: t.reportThisMonth, last_month: t.reportLastMonth, year: t.reportThisYear };
  const empty = report.collected === 0 && report.estimatesSent === 0;

  return (
    <main className="pb-6">
      <PageHeader title={`📊 ${t.reportTitle}`} backHref="/money" backLabel={t.back} />
      <div className="px-4">
        <nav className="grid grid-cols-3 gap-1 rounded-xl bg-[#eef1ef] p-1 text-center text-sm font-semibold lg:max-w-md">
          {PERIODS.map((p) => (
            <Link key={p} href={`/report?p=${p}`} replace
              className={`rounded-lg py-1.5 ${p === period ? "bg-white text-brand-dark shadow-sm" : "text-muted"}`}>
              {label[p]}
            </Link>
          ))}
        </nav>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-[14px] border border-line bg-white p-3">
            <p className="text-[22px] font-extrabold tracking-tight text-brand">{money(report.collected)}</p>
            <p className="text-[12px] font-semibold text-muted">{t.reportCollected} · {report.paymentsCount === 1 ? t.reportPayment1 : fill(t.reportPayments, report.paymentsCount)}</p>
          </div>
          <Link href="/money" className="rounded-[14px] border border-line bg-white p-3 active:bg-gray-50">
            <p className="text-[22px] font-extrabold tracking-tight text-amber-700">{money(report.owed)}</p>
            <p className="text-[12px] font-semibold text-muted">{t.reportOwedNow}</p>
          </Link>
        </div>

        {empty && <p className="card mt-3 text-center text-sm text-muted">{t.reportNothing}</p>}

        <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-4">
        {report.byMethod.length > 0 && (
          <section className="card mt-3">
            <h2 className="font-bold">{t.reportByMethod}</h2>
            <ul className="mt-2 space-y-1.5">
              {report.byMethod.map(([method, cents]) => (
                <li key={method} className="flex items-center gap-2 text-sm">
                  <span className="w-20 shrink-0">{methodLabel(method, t)}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-[#eef1ef]">
                    <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.max(4, (cents / report.collected) * 100)}%` }} />
                  </span>
                  <span className="w-20 shrink-0 text-right font-semibold tabular-nums">{money(cents)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {report.estimatesSent > 0 && (
          <section className="card mt-3">
            <h2 className="font-bold">{t.reportEstimates}</h2>
            <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
              {[[t.reportSent, report.estimatesSent], [t.reportWon, report.estimatesWon], [t.reportWaiting, report.estimatesWaiting]].map(([k, v]) => (
                <div key={k}>
                  <dd className="text-xl font-extrabold tabular-nums">{v}</dd>
                  <dt className="text-[11.5px] font-semibold leading-tight text-muted">{k}</dt>
                </div>
              ))}
            </dl>
            {report.closeRate !== null && (
              <p className="mt-3 text-sm font-semibold">🎯 {fill(t.reportCloseRate, Math.round(report.closeRate * 10))}</p>
            )}
            {report.averageJob !== null && (
              <p className="mt-1 text-sm">{t.reportAverageJob}: <b>{money(report.averageJob)}</b></p>
            )}
          </section>
        )}

        {(report.taxCollected > 0 || report.fees > 0) && (
          <section className="card mt-3 space-y-2 text-sm">
            {report.taxCollected > 0 && (
              <div>
                <p className="flex justify-between"><span className="font-semibold">{t.reportTax}</span><b className="tabular-nums">{money(report.taxCollected)}</b></p>
                <p className="text-xs text-muted">{t.reportTaxHelp}</p>
              </div>
            )}
            {report.fees > 0 && (
              <p className="flex justify-between"><span className="font-semibold">{t.reportFees}</span><b className="tabular-nums">{money(report.fees)}</b></p>
            )}
          </section>
        )}

        {report.sources.length > 0 && (
          <section className="card mt-3">
            <h2 className="font-bold">{t.reportSources}</h2>
            <p className="text-xs text-muted">{t.reportSourcesHelp}</p>
            <ul className="mt-2 divide-y divide-line text-sm">
              {report.sources.map(([source, v]) => (
                <li key={source || "none"} className="flex items-center justify-between py-1.5">
                  <span>
                    <span className="font-semibold">{source ? t.sources[source as Exclude<CustomerSource, "">] ?? source : t.sourceUnknown}</span>
                    {v.customers > 0 && <span className="text-muted"> · {v.customers === 1 ? t.reportNewCustomer1 : fill(t.reportNewCustomers, v.customers)}</span>}
                  </span>
                  <b className="tabular-nums">{v.paid > 0 ? money(v.paid) : ""}</b>
                </li>
              ))}
            </ul>
          </section>
        )}
        <JobProfit t={t} lang={lang} from={periodRange(period).from} to={periodRange(period).to} />
        </div>
      </div>
    </main>
  );
}

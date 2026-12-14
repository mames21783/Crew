import Link from "next/link";
import { countCustomers, estimateStats, listEstimates, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { Greeting } from "@/components/Greeting";
import { TodayDate } from "@/components/TodayDate";
import { ChevronRightIcon } from "@/components/Icons";
import { EstimateList } from "../estimates/EstimateList";

export default async function HomePage() {
  const { business } = await requireBusiness();
  const { t, lang } = await getT();
  const [customers, stats, estimates] = await Promise.all([countCustomers(), estimateStats(), listEstimates()]);
  const firstName = business.owner_name.split(" ")[0] ?? "";
  const recent = estimates.slice(0, 5);

  return (
    <main className="px-4 pt-4">
      <p className="truncate text-[13px] text-muted"><TodayDate lang={lang} /> · {business.name}</p>
      <h1 className="mt-0.5 text-2xl font-bold tracking-tight">
        <Greeting t={t} name={firstName} /> 👋
      </h1>

      <div className="mt-3.5 grid grid-cols-3 gap-2">
        <Link href="/customers" className="rounded-[14px] border border-line bg-white p-2.5 active:bg-gray-50">
          <p className="text-[19px] font-extrabold tracking-tight">{customers}</p>
          <p className="text-[11.5px] font-semibold text-muted">{t.customersCount}</p>
        </Link>
        <Link href="/estimates" className="rounded-[14px] border border-line bg-white p-2.5 active:bg-gray-50">
          <p className="text-[19px] font-extrabold tracking-tight text-amber-700">{formatMoney(stats.waiting, lang).replace(/\.00$/, "")}</p>
          <p className="text-[11.5px] font-semibold text-muted">{t.toAccept}</p>
        </Link>
        <Link href="/estimates" className="rounded-[14px] border border-line bg-white p-2.5 active:bg-gray-50">
          <p className="text-[19px] font-extrabold tracking-tight text-brand">{formatMoney(stats.acceptedThisMonth, lang).replace(/\.00$/, "")}</p>
          <p className="text-[11.5px] font-semibold text-muted">{t.acceptedMonth}</p>
        </Link>
      </div>

      <div className="mt-3.5 grid grid-cols-2 gap-2.5">
        <Link href={customers === 0 ? "/customers/new" : "/estimates/new"}
          className="flex items-center gap-2.5 rounded-[14px] border border-brand bg-brand px-3 py-3.5 font-bold text-white active:bg-brand-dark">
          <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[11px] bg-white/20 text-xl" aria-hidden="true">🎙️</span>
          <span className="text-[14.5px] leading-tight">
            {t.newEstimate}
            <span className="block text-xs font-medium opacity-85">{t.newEstimateSub}</span>
          </span>
        </Link>
        <Link href="/customers/new"
          className="flex items-center gap-2.5 rounded-[14px] border border-line bg-white px-3 py-3.5 text-[14.5px] font-bold active:bg-gray-50">
          <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[11px] bg-brand-light text-xl" aria-hidden="true">👤</span>
          {t.newCustomer}
        </Link>
      </div>

      {customers === 0 ? (
        <Link href="/customers/new" className="card mt-4 flex items-center gap-3 active:bg-gray-50">
          <div className="flex-1">
            <p className="font-semibold">{t.addFirstCustomer}</p>
            <p className="text-sm text-muted">{t.addFirstCustomerSub}</p>
          </div>
          <ChevronRightIcon className="h-5 w-5 text-gray-400" />
        </Link>
      ) : (
        <>
          <div className="flex items-baseline justify-between">
            <h2 className="section-title">{t.recentEstimates}</h2>
            {recent.length > 0 && (
              <Link href="/estimates" className="text-sm font-semibold text-brand">{t.seeAll}</Link>
            )}
          </div>
          {recent.length > 0 ? (
            <EstimateList estimates={recent} t={t} lang={lang} />
          ) : (
            <div className="card text-center">
              <p className="text-sm text-muted">{t.noEstimatesSub}</p>
            </div>
          )}
        </>
      )}

      <div className="mt-4 rounded-2xl bg-brand-light p-3.5">
        <p className="font-semibold text-brand-dark">{t.nextSteps}</p>
        <p className="mt-1 text-sm text-gray-700">{t.nextStepsBody}</p>
      </div>
    </main>
  );
}

import Link from "next/link";
import { ChevronRightIcon } from "@/components/Icons";
import { brand } from "@/config/brand";
import { getViewer, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { formatPhone } from "@/lib/phone";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { PageHeader } from "@/components/PageHeader";
import { TradePicker } from "@/components/TradePicker";
import { viewerIsFounder } from "@/lib/founder";
import { updateTrades } from "./actions";

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const { saved } = await searchParams;
  const { business } = await requireBusiness();
  const viewer = await getViewer();
  const { lang, t } = await getT();
  const founder = await viewerIsFounder();

  return (
    <main>
      <PageHeader title={t.settings} backHref="/home" backLabel={t.back} />
      <section className="card mx-4">
        <h2 className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{t.yourBusiness}</h2>
        <p className="mt-1 text-lg font-semibold">{business.name}</p>
        {business.owner_name && <p className="text-gray-600">{business.owner_name}</p>}
        {business.phone && <p className="text-gray-600">{formatPhone(business.phone)}</p>}
      </section>

      <form action={updateTrades} className="card mx-4 mt-4">
        <h2 className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{t.yourTrades}</h2>
        <p className="mt-1 mb-3 text-sm text-gray-600">{t.tradesHelp}</p>
        <TradePicker lang={lang} selected={business.trades ?? []} />
        <button className="btn-secondary mt-3">{saved === "trades" ? `✓ ${t.save}` : t.save}</button>
      </form>

      <Link href="/settings/prices" className="card mx-4 mt-4 flex items-center gap-3 active:bg-gray-50">
        <span className="text-xl" aria-hidden="true">🧮</span>
        <span className="flex-1 font-semibold">{t.pricesLink}</span>
        <ChevronRightIcon className="h-5 w-5 text-[#b5bfba]" />
      </Link>

      <section className="card mx-4 mt-4 flex items-center justify-between">
        <span className="font-semibold">{t.language}</span>
        <LanguageSwitch lang={lang} />
      </section>

      <Link href="/plan" className="card mx-4 mt-4 flex items-center gap-3 active:bg-gray-50">
        <span className="text-xl" aria-hidden="true">⭐</span>
        <span className="flex-1 font-semibold">{t.myPlan}</span>
        <ChevronRightIcon className="h-5 w-5 text-[#b5bfba]" />
      </Link>

      <Link href="/help" className="card mx-4 mt-4 flex items-center gap-3 active:bg-gray-50">
        <span className="text-xl" aria-hidden="true">💬</span>
        <span className="flex-1 font-semibold">{t.helpLink}</span>
        <ChevronRightIcon className="h-5 w-5 text-[#b5bfba]" />
      </Link>

      {founder && (
        <Link href="/founder" className="card mx-4 mt-4 flex items-center gap-3 border-2 border-ink active:bg-gray-50">
          <span className="text-xl" aria-hidden="true">🛠️</span>
          <span className="flex-1 font-semibold">Cuadrix HQ (founder)</span>
          <ChevronRightIcon className="h-5 w-5 text-[#b5bfba]" />
        </Link>
      )}

      <Link href="/privacy" className="card mx-4 mt-4 flex items-center gap-3 active:bg-gray-50">
        <span className="text-xl" aria-hidden="true">🔒</span>
        <span className="flex-1 font-semibold">{t.privacyLink}</span>
        <ChevronRightIcon className="h-5 w-5 text-[#b5bfba]" />
      </Link>

      <section className="card mx-4 mt-4">
        <p className="text-sm text-gray-600">
          {t.signedInAs} <strong>{viewer.email ?? (viewer.phone ? formatPhone(viewer.phone) : "")}</strong>
        </p>
        <form action="/auth/signout" method="post" className="mt-3">
          <button className="btn-secondary">{t.signOut}</button>
        </form>
      </section>

      <p className="mt-8 text-center text-xs text-gray-400">
        {brand.name} · {brand.company}
      </p>
    </main>
  );
}

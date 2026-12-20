import Link from "next/link";
import { ChevronRightIcon } from "@/components/Icons";
import { brand } from "@/config/brand";
import { getViewer, readDb, requireBusiness } from "@/lib/data";
import { loadPilotAgreement } from "@/lib/pilot-agreement";
import { getT } from "@/lib/i18n";
import { formatPhone } from "@/lib/phone";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { PageHeader } from "@/components/PageHeader";
import { TradePicker } from "@/components/TradePicker";
import { viewerIsFounder } from "@/lib/founder";
import { phoneLoginOn } from "@/lib/env";
import { setWeeklySummary, updateBusiness, updateTrades } from "./actions";
import { LogoForm } from "./LogoForm";
import { logoUrl } from "@/lib/branding";
import { SignInWays } from "./SignInWays";
import { reviewsVisible } from "@/lib/google-reviews";
import { reviewWords } from "@/lib/reviews-words";

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const { saved, error } = await searchParams;
  const { business, role } = await requireBusiness();
  const support = role === "support";
  const viewer = await getViewer();
  const { lang, t } = await getT();
  const founder = await viewerIsFounder();
  const agreement = await loadPilotAgreement(await readDb(), business.id);
  // On unless they turned it off. No row (or 0036 not run yet) means on.
  const { data: prefs } = await (await readDb()).from("business_prefs").select("weekly_summary").eq("business_id", business.id).maybeSingle();
  const weeklyOn = prefs?.weekly_summary !== false;
  const showReviews = (await reviewsVisible()).visible;

  return (
    <main>
      <PageHeader title={t.settings} backHref="/home" backLabel={t.back} />
      {support ? (
        <section className="card mx-4">
          <h2 className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{t.yourBusiness}</h2>
          <p className="mt-1 text-lg font-semibold">{business.name}</p>
          <p className="text-xs text-muted">🔒 The owner&apos;s own details are private in admin mode.</p>
        </section>
      ) : (
        <form action={updateBusiness} className="card mx-4 space-y-3">
          <h2 className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{t.yourBusiness}</h2>
          <div>
            <label htmlFor="name" className="field-label">{t.businessName}</label>
            <input id="name" name="name" className="field-input" defaultValue={business.name}
              required maxLength={120} aria-invalid={error === "business"} />
            {error === "business" && <p className="mt-1 text-sm text-red-600">{t.required}</p>}
          </div>
          <div>
            <label htmlFor="owner_name" className="field-label">{t.ownerName}</label>
            <input id="owner_name" name="owner_name" className="field-input" autoComplete="name"
              defaultValue={business.owner_name ?? ""} maxLength={120} />
          </div>
          <div>
            <label htmlFor="phone" className="field-label">{t.businessPhone}</label>
            <input id="phone" name="phone" type="tel" inputMode="tel" className="field-input" autoComplete="tel"
              defaultValue={business.phone ? formatPhone(business.phone) : ""} placeholder="(914) 555-0187" maxLength={40} />
          </div>
          <button className="btn-secondary">{saved === "business" ? `✓ ${t.save}` : t.save}</button>
        </form>
      )}

      {!support && (
        <LogoForm logoUrl={logoUrl(business.logo_path)} businessName={business.name} words={{
          logoTitle: t.logoTitle, logoHelp: t.logoHelp, logoPick: t.logoPick, logoChange: t.logoChange,
          logoRemove: t.logoRemove, logoSaving: t.logoSaving, logoSaved: t.logoSaved, logoError: t.logoError,
          logoNotReady: t.logoNotReady,
        }} />
      )}

      {!support && (
        <form action={setWeeklySummary} className="card mx-4 mt-4" data-testid="weekly-summary">
          <div className="flex items-center gap-2">
            <h2 className="flex-1 font-semibold">📊 {t.weeklyTitle}</h2>
            <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${weeklyOn ? "bg-brand-light text-brand-dark" : "bg-gray-100 text-muted"}`}>
              {weeklyOn ? t.weeklyIsOn : t.weeklyIsOff}
            </span>
          </div>
          <p className="mt-1 text-sm text-gray-600">{t.weeklyHelp}</p>
          {!business.phone && <p className="mt-1 text-sm font-medium text-amber-800">{t.weeklyNoPhone}</p>}
          <input type="hidden" name="on" value={weeklyOn ? "0" : "1"} />
          <button className="btn-secondary mt-3">{weeklyOn ? t.weeklyTurnOff : t.weeklyTurnOn}</button>
        </form>
      )}

      <form action={updateTrades} className="card mx-4 mt-4">
        <h2 className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{t.yourTrades}</h2>
        <p className="mt-1 mb-3 text-sm text-gray-600">{t.tradesHelp}</p>
        <TradePicker lang={lang} selected={business.trades ?? []} />
        <button className="btn-secondary mt-3">{saved === "trades" ? `✓ ${t.save}` : t.save}</button>
      </form>

      <Link href="/settings/reminders" data-testid="settings-reminders" className="card mx-4 mt-4 flex items-center gap-3 active:bg-gray-50">
        <span className="text-xl" aria-hidden="true">⏰</span>
        <span className="flex-1 font-semibold">{t.remindTitle}</span>
        <ChevronRightIcon className="h-5 w-5 text-[#b5bfba]" />
      </Link>

      {showReviews && (
        <Link href="/reviews" data-testid="settings-google-reviews" className="card mx-4 mt-4 flex items-center gap-3 active:bg-gray-50">
          <span className="text-xl" aria-hidden="true">⭐</span>
          <span className="flex-1 font-semibold">{reviewWords[lang].settingsLink}</span>
          <ChevronRightIcon className="h-5 w-5 text-[#b5bfba]" />
        </Link>
      )}

      <Link href="/settings/export" data-testid="settings-export" className="card mx-4 mt-4 flex items-center gap-3 active:bg-gray-50">
        <span className="text-xl" aria-hidden="true">📤</span>
        <span className="flex-1 font-semibold">{t.qbLink}</span>
        <ChevronRightIcon className="h-5 w-5 text-[#b5bfba]" />
      </Link>

      <Link href="/papers" data-testid="settings-papers" className="card mx-4 mt-4 flex items-center gap-3 active:bg-gray-50">
        <span className="text-xl" aria-hidden="true">📋</span>
        <span className="flex-1 font-semibold">{t.papersLink}</span>
        <ChevronRightIcon className="h-5 w-5 text-[#b5bfba]" />
      </Link>

      <Link href="/team" className="card mx-4 mt-4 flex items-center gap-3 active:bg-gray-50">
        <span className="text-xl" aria-hidden="true">👷</span>
        <span className="flex-1 font-semibold">{t.teamTitle}</span>
        <ChevronRightIcon className="h-5 w-5 text-[#b5bfba]" />
      </Link>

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

      <Link href="/agreement" className="card mx-4 mt-4 flex items-center gap-3 active:bg-gray-50">
        <span className="text-xl" aria-hidden="true">📝</span>
        <span className="flex-1 font-semibold">{t.agreementLink}</span>
        {agreement && agreement !== "missing" && (
          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${agreement.status === "complete" ? "bg-brand-light text-brand-dark" : "bg-amber-100 text-amber-900"}`}>
            {agreement.status === "complete" ? t.agreementDoneBadge : t.agreementWaitingBadge}
          </span>
        )}
        {agreement === null && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">{t.agreementToSign}</span>}
        <ChevronRightIcon className="h-5 w-5 text-[#b5bfba]" />
      </Link>

      <Link href="/referrals" className="card mx-4 mt-4 flex items-center gap-3 active:bg-gray-50">
        <span className="text-xl" aria-hidden="true">🎁</span>
        <span className="flex-1 font-semibold">{t.referLink}</span>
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

      {!support && <SignInWays t={t} email={viewer.email} phone={viewer.phone} phoneOn={phoneLoginOn} />}

      {!support && (
        <section className="card mx-4 mt-4">
          <p className="text-sm text-gray-600">
            {t.signedInAs} <strong>{viewer.email ?? (viewer.phone ? formatPhone(viewer.phone) : "")}</strong>
          </p>
          <form action="/auth/signout" method="post" className="mt-3">
            <button className="btn-secondary">{t.signOut}</button>
          </form>
        </section>
      )}

      <p className="mt-8 text-center text-xs text-gray-400">
        {brand.name} · {brand.company}
      </p>
    </main>
  );
}

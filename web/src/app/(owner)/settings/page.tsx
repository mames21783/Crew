import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRightIcon } from "@/components/Icons";
import { brand } from "@/config/brand";
import { getViewer, readDb, requireBusiness } from "@/lib/data";
import { loadPilotAgreement } from "@/lib/pilot-agreement";
import { getT } from "@/lib/i18n";
import { formatPhone } from "@/lib/phone";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { PageHeader } from "@/components/PageHeader";
import { Guide, GuideMark } from "@/components/Guide";
import { voiceConfigured } from "@/lib/voice";
import { Fold } from "@/components/Fold";
import { TradePicker } from "@/components/TradePicker";
import { viewerIsFounder } from "@/lib/founder";
import { phoneLoginOn } from "@/lib/env";
import { setWeeklySummary, updateBusiness, updateTrades } from "./actions";
import { LogoForm } from "./LogoForm";
import { logoUrl } from "@/lib/branding";
import { SignInWays } from "./SignInWays";
import { PhoneAlertsCard } from "@/components/PhoneAlerts";
import { isDemoViewer } from "@/lib/demo-server";

function Row({ href, icon, text, badge, testId }: { href: string; icon: string; text: string; badge?: ReactNode; testId?: string }) {
  return (
    <Link href={href} data-testid={testId} className="card mx-4 mt-3 flex items-center gap-3 active:bg-gray-50">
      <span className="text-xl" aria-hidden="true">{icon}</span>
      <span className="flex-1 font-semibold">{text}</span>
      {badge}
      <ChevronRightIcon className="h-5 w-5 text-[#b5bfba]" />
    </Link>
  );
}

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const { saved, error, open, guia } = await searchParams;
  const { business, role } = await requireBusiness();
  const support = role === "support";
  const viewer = await getViewer();
  const { lang, t } = await getT();
  const founder = await viewerIsFounder();
  const agreement = await loadPilotAgreement(await readDb(), business.id);
  // On unless they turned it off. No row (or 0036 not run yet) means on.
  const { data: prefs } = await (await readDb()).from("business_prefs").select("weekly_summary").eq("business_id", business.id).maybeSingle();
  const weeklyOn = prefs?.weekly_summary !== false;

  const agreementDone = agreement !== "missing" && agreement?.status === "complete";
  const badge = agreement === "missing" ? null : (
    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${agreementDone ? "bg-brand-light text-brand-dark" : "bg-amber-100 text-amber-900"}`}>
      {agreementDone ? t.agreementDoneBadge : agreement ? t.agreementWaitingBadge : t.agreementToSign}
    </span>
  );
  // After a save, the part that was saved is open again. Links from other screens open theirs with ?open=.
  const at = saved === "weekly" ? "customers" : saved || error ? "business" : open;

  const guide = guia === "1" && !support;

  return (
    <main>
      {guide && <Guide kind="business" t={t} lang={lang} serverVoice={voiceConfigured} />}
      <PageHeader title={t.settings} backHref="/home" backLabel={t.back} />

      <Fold icon="🏠" title={t.yourBusiness} sub={t.setBusinessSub} open={at === "business"} testId="settings-business" className="mt-3 [&>summary]:mx-4 [&>*:not(summary)]:ml-8">
        {support ? (
          <section className="card mx-4 mt-3">
            <h2 className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{t.yourBusiness}</h2>
            <p className="mt-1 text-lg font-semibold">{business.name}</p>
            <p className="text-xs text-muted">🔒 The owner&apos;s own details are private in admin mode.</p>
          </section>
        ) : (
          <form action={updateBusiness} className="card mx-4 mt-3 space-y-3">
            <div>
              <label htmlFor="name" className="field-label">{t.businessName}</label>
              <input id="name" name="name" className="field-input" defaultValue={business.name}
                required maxLength={120} aria-invalid={error === "business"} />
              {error === "business" && <p className="mt-1 text-sm text-red-600">{t.missField.replace("{field}", t.businessName)}</p>}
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
            {guide && <GuideMark />}
            <button data-guide={guide ? "save" : undefined} className="btn-secondary">{saved === "business" ? `✓ ${t.save}` : t.save}</button>
          </form>
        )}
        {!support && (
          <LogoForm logoUrl={logoUrl(business.logo_path)} businessName={business.name} words={{
            logoTitle: t.logoTitle, logoHelp: t.logoHelp, logoPick: t.logoPick, logoChange: t.logoChange,
            logoRemove: t.logoRemove, logoSaving: t.logoSaving, logoSaved: t.logoSaved, logoError: t.logoError,
            logoNotReady: t.logoNotReady,
          }} />
        )}
        <form action={updateTrades} className="card mx-4 mt-3">
          <h2 className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{t.yourTrades}</h2>
          <label htmlFor="trades-box" className="mt-1 mb-3 block text-sm text-gray-600">{t.tradesHelp}</label>
          <TradePicker t={t} lang={lang} selected={business.trades ?? []} />
          <button className="btn-secondary mt-3">{saved === "trades" ? `✓ ${t.save}` : t.save}</button>
        </form>
        <Row href="/settings/prices" icon="🧮" text={t.pricesLink} />
      </Fold>

      <Fold icon="💬" title={t.setCustomers} sub={t.setCustomersSub} open={at === "customers"} testId="settings-customers" className="mt-3 [&>summary]:mx-4 [&>*:not(summary)]:ml-8">
        <Row href="/settings/reminders" icon="⏰" text={t.remindTitle} testId="settings-reminders" />
        {!support && !(await isDemoViewer()) && (
          <PhoneAlertsCard words={{
            title: t.alertsTitle, help: t.alertsHelp, on: t.weeklyIsOn, off: t.weeklyIsOff, turnOn: t.alertsTurnOn, turnOff: t.alertsTurnOff,
            blocked: t.alertsBlocked, install: t.alertsInstall, installLink: t.alertsInstallLink, failed: t.alertsFailed,
          }} />
        )}
        {!support && (
          <form action={setWeeklySummary} className="card mx-4 mt-3" data-testid="weekly-summary">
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
      </Fold>

      <Fold icon="👷" title={t.setTeam} sub={t.setTeamSub} open={at === "team"} testId="settings-team" badge={!agreementDone && badge} className="mt-3 [&>summary]:mx-4 [&>*:not(summary)]:ml-8">
        <Row href="/team" icon="👷" text={t.teamTitle} />
        <Row href="/papers" icon="📋" text={t.papersLink} testId="settings-papers" />
        <Row href="/settings/export" icon="📤" text={t.qbLink} testId="settings-export" />
        <Row href="/agreement?from=settings" icon="📝" text={t.agreementLink} badge={badge} />
      </Fold>

      <Fold icon="👤" title={t.setAccount} sub={t.setAccountSub} open={at === "account"} testId="settings-account" className="mt-3 [&>summary]:mx-4 [&>*:not(summary)]:ml-8">
        <section className="card mx-4 mt-3 flex items-center justify-between">
          <span className="font-semibold">{t.language}</span>
          <LanguageSwitch lang={lang} />
        </section>
        <Row href="/plan" icon="⭐" text={t.myPlan} />
        <Row href="/referrals" icon="🎁" text={t.referLink} />
        <Row href="/help" icon="🙋" text={t.helpLink} />
        <Row href="/privacy" icon="🔒" text={t.privacyLink} />
        {!support && <SignInWays t={t} email={viewer.email} phone={viewer.phone} phoneOn={phoneLoginOn} />}

        {!support && (
          <section className="card mx-4 mt-3">
            <p className="text-sm text-gray-600">
              {t.signedInAs} <strong>{viewer.email ?? (viewer.phone ? formatPhone(viewer.phone) : "")}</strong>
            </p>
            <form action="/auth/signout" method="post" className="mt-3">
              <button className="btn-secondary">{t.signOut}</button>
            </form>
          </section>
        )}

        {!support && (
          <Link href="/delete-account" data-testid="settings-delete-account" className="mx-4 mt-6 block text-center text-sm font-semibold text-red-600">
            {t.deleteAccount}
          </Link>
        )}
      </Fold>

      {founder && (
        <Link href="/founder" className="card mx-4 mt-3 flex items-center gap-3 border-2 border-ink active:bg-gray-50">
          <span className="text-xl" aria-hidden="true">🛠️</span>
          <span className="flex-1 font-semibold">Cuadrix HQ (founder)</span>
          <ChevronRightIcon className="h-5 w-5 text-[#b5bfba]" />
        </Link>
      )}

      <p className="mt-8 text-center text-xs text-gray-400">
        {brand.name} · {brand.company}
      </p>
    </main>
  );
}

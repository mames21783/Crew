import { Suspense } from "react";
import { requireBusiness } from "@/lib/data";
import { getSupportSession } from "@/lib/support";
import { SupportBanner } from "./SupportBanner";
import { getT } from "@/lib/i18n";
import type { Dict } from "@/lib/dictionary";
import { AppTopBar } from "@/components/AppTopBar";
import { TabBar } from "@/components/TabBar";
import { SideNav } from "@/components/SideNav";
import { DesktopFrame } from "@/components/DesktopFrame";
import { DemoSendGuard } from "@/components/DemoMode";
import { isDemoViewer } from "@/lib/demo-server";
import { ownerIsStashed } from "@/lib/owner-stash-server";
import { logoUrl } from "@/lib/branding";
import type { Lang } from "@/lib/dictionary";
import { voiceConfigured } from "@/lib/voice";
import { SeenPing } from "@/components/SeenPing";
import { StoreApp } from "@/components/StoreApp";
import { PhoneAlerts } from "@/components/PhoneAlerts";

// The green top bar and the bottom tabs only need the language cookie, so
// they show the moment the app opens. Anything that needs the database waits
// in its own <Suspense>, and the page shows loading.tsx until its data is in.
// On a laptop (lg and up) a side menu replaces the top bar and bottom tabs,
// and DesktopFrame lets list screens use the extra width.

export default async function OwnerLayout({ children }: LayoutProps<"/">) {
  const { t, lang } = await getT();
  return (
    <div className="mx-auto min-h-dvh max-w-md bg-page pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:max-w-none lg:pb-0 lg:pl-60">
      <Suspense fallback={<SideNav t={t} lang={lang} />}>
        <BusinessSideNav t={t} lang={lang} />
      </Suspense>
      <Suspense fallback={null}>
        <SupportBannerSlot />
      </Suspense>
      <Suspense fallback={<AppTopBar t={t} lang={lang} />}>
        <BusinessTopBar t={t} lang={lang} />
      </Suspense>
      <Suspense fallback={null}>
        <DemoBanner t={t} />
      </Suspense>
      <DesktopFrame>{children}</DesktopFrame>
      <Suspense fallback={null}>
        <DemoGuard t={t} />
      </Suspense>
      <TabBar t={t} />
      <SeenPing />
      <StoreApp words={{ title: t.pushAskTitle, body: t.pushAskBody, yes: t.pushAskYes, later: t.pushAskLater }} />
      <Suspense fallback={null}>
        <PhoneAlertsSlot t={t} />
      </Suspense>
    </div>
  );
}

/** The top bar with the owner's own logo and business name. */
async function BusinessTopBar({ t, lang }: { t: Dict; lang: Lang }) {
  const { business } = await requireBusiness();
  return <AppTopBar t={t} lang={lang} serverVoice={voiceConfigured} business={{ name: business.name, logoUrl: logoUrl(business.logo_path), trades: business.trades }} />;
}

/** The laptop side menu, with the owner's logo and business name. */
async function BusinessSideNav({ t, lang }: { t: Dict; lang: Lang }) {
  const { business } = await requireBusiness();
  return <SideNav t={t} lang={lang} serverVoice={voiceConfigured} business={{ name: business.name, logoUrl: logoUrl(business.logo_path), trades: business.trades }} />;
}

async function SupportBannerSlot() {
  // Also sends someone with no business yet to onboarding, on every owner page.
  const { business } = await requireBusiness();
  const support = await getSupportSession();
  return support ? <SupportBanner name={business.name} /> : null;
}

async function DemoBanner({ t }: { t: Dict }) {
  if (!(await isDemoViewer())) return null;
  const ownerWaiting = await ownerIsStashed();
  return (
    <div className="flex items-center gap-2 bg-amber-50 px-4 py-2 text-[13px] font-semibold text-amber-900">
      <span className="flex-1">🧪 {t.demoBanner}</span>
      <form action="/auth/signout" method="post">
        <button className="rounded-full bg-white px-3 py-1 text-xs font-bold shadow-sm active:bg-amber-100">{ownerWaiting ? t.demoBackToAccount : t.demoExit}</button>
      </form>
    </div>
  );
}

/** Alerts for Cuadrix on the home screen: never for the demo or for Cuadrix in admin mode. */
async function PhoneAlertsSlot({ t }: { t: Dict }) {
  if ((await isDemoViewer()) || (await getSupportSession())) return null;
  return <PhoneAlerts words={{ title: t.pushAskTitle, body: t.alertsAskBody, yes: t.alertsTurnOn, later: t.pushAskLater }} />;
}

async function DemoGuard({ t }: { t: Dict }) {
  if (!(await isDemoViewer())) return null;
  return <DemoSendGuard title={t.demoSendTitle} note={t.demoSendNote} close={t.demoSendClose} />;
}

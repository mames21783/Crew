import { requireBusiness } from "@/lib/data";
import { getSupportSession } from "@/lib/support";
import { SupportBanner } from "./SupportBanner";
import { getT } from "@/lib/i18n";
import { AppTopBar } from "@/components/AppTopBar";
import { TabBar } from "@/components/TabBar";
import { DemoSendGuard } from "@/components/DemoMode";
import { isDemoViewer } from "@/lib/demo-server";
import { ownerIsStashed } from "@/lib/owner-stash-server";

export default async function OwnerLayout({ children }: LayoutProps<"/">) {
  const { business } = await requireBusiness();
  const { t, lang } = await getT();
  const support = await getSupportSession();
  const demo = await isDemoViewer();
  const ownerWaiting = demo && (await ownerIsStashed());
  return (
    <div className="mx-auto min-h-dvh max-w-md bg-page pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
      {support && <SupportBanner name={business.name} />}
      <AppTopBar t={t} lang={lang} />
      {demo && (
        <div className="flex items-center gap-2 bg-amber-50 px-4 py-2 text-[13px] font-semibold text-amber-900">
          <span className="flex-1">🧪 {t.demoBanner}</span>
          <form action="/auth/signout" method="post">
            <button className="rounded-full bg-white px-3 py-1 text-xs font-bold shadow-sm active:bg-amber-100">{ownerWaiting ? t.demoBackToAccount : t.demoExit}</button>
          </form>
        </div>
      )}
      {children}
      {demo && <DemoSendGuard title={t.demoSendTitle} note={t.demoSendNote} close={t.demoSendClose} />}
      <TabBar t={t} />
    </div>
  );
}

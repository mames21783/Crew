import { redirect } from "next/navigation";
import { brand } from "@/config/brand";
import { getMembership } from "@/lib/data";
import { getT } from "@/lib/i18n";
import Link from "next/link";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { HelpButton } from "@/components/HelpButton";
import { voiceConfigured } from "@/lib/voice";

/** The crew's app: just their jobs. Owners and office who land here go to the owner app. */
export default async function CrewLayout({ children }: LayoutProps<"/">) {
  const membership = await getMembership();
  if (!membership) redirect("/onboarding");
  if (membership.role !== "crew_lead" && membership.role !== "worker") redirect("/schedule");
  const { t, lang } = await getT();
  return (
    <div className="mx-auto min-h-dvh max-w-md bg-page pb-8">
      <header className="sticky top-0 z-20 flex items-center gap-2 bg-brand px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3 text-white">
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[17px] font-extrabold">{membership.business.name}</span>
          <span className="block text-[11px] font-semibold opacity-75">via {brand.name}</span>
        </span>
        <LanguageSwitch lang={lang} dark />
        <HelpButton t={t} lang={lang} variant="topbar" serverVoice={voiceConfigured} crew />
        <form action="/auth/signout" method="post">
          <button className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold">{t.signOut}</button>
        </form>
      </header>
      {children}
      <Link href="/delete-account" className="mt-10 block text-center text-xs font-semibold text-gray-400" data-testid="crew-delete-account">
        {t.deleteAccount}
      </Link>
    </div>
  );
}

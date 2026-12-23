import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { JOIN_COOKIE, isInviteToken } from "@/lib/crew-rules";
import { brand } from "@/config/brand";
import { getMembership } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { HelpButton } from "@/components/HelpButton";
import { ListenButton } from "@/components/ListenButton";
import { START_COOKIE, readStart } from "@/lib/start";
import { OnboardingForm } from "./OnboardingForm";

export default async function OnboardingPage() {
  if (await getMembership()) redirect("/home");
  // A crew member who signed in from an invite link joins that team instead of starting a business.
  const jar = await cookies();
  const join = jar.get(JOIN_COOKIE)?.value ?? "";
  if (isInviteToken(join)) redirect(`/unirse/${join}`);
  const { lang, t } = await getT();
  return (
    <main className="mx-auto max-w-md px-5 pt-[max(env(safe-area-inset-top),2rem)] pb-10">
      <div className="flex items-center justify-between">
        <span className="text-2xl font-extrabold tracking-tight text-brand">{brand.name}</span>
        <span className="flex items-center gap-2">
          <LanguageSwitch lang={lang} />
          {/* No business yet, so no Help page to read answers on and no server voice. */}
          <HelpButton t={t} lang={lang} variant="topbar" crew />
        </span>
      </div>
      <div className="card mt-6">
        <h1 className="text-xl font-bold">{t.onboardTitle}</h1>
        <p className="mt-1 text-sm text-gray-600">{t.onboardIntro}</p>
        <div className="mt-4">
          <ListenButton sentences={[t.onboardTitle, t.onboardListen]} lang={lang} label={t.listen} stopLabel={t.listenStop} />
        </div>
        <OnboardingForm t={t} lang={lang} names={readStart(jar.get(START_COOKIE)?.value)} />
      </div>
    </main>
  );
}

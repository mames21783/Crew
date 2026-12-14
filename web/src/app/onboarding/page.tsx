import { redirect } from "next/navigation";
import { brand } from "@/config/brand";
import { getMembership } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { OnboardingForm } from "./OnboardingForm";

export default async function OnboardingPage() {
  if (await getMembership()) redirect("/home");
  const { lang, t } = await getT();
  return (
    <main className="mx-auto max-w-md px-5 pt-[max(env(safe-area-inset-top),2rem)] pb-10">
      <div className="flex items-center justify-between">
        <span className="text-2xl font-extrabold tracking-tight text-brand">{brand.name}</span>
        <LanguageSwitch lang={lang} />
      </div>
      <div className="card mt-6">
        <h1 className="text-xl font-bold">{t.onboardTitle}</h1>
        <p className="mt-1 text-sm text-gray-600">{t.onboardIntro}</p>
        <OnboardingForm t={t} lang={lang} />
      </div>
    </main>
  );
}

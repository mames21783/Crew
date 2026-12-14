import { redirect } from "next/navigation";
import { brand } from "@/config/brand";
import { loginMethods } from "@/lib/env";
import { getT } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) redirect("/home");

  const { lang, t } = await getT();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-[max(env(safe-area-inset-top),2.5rem)] pb-10">
      <div className="flex items-center justify-between">
        <span className="text-2xl font-extrabold tracking-tight text-brand">{brand.name}</span>
        <LanguageSwitch lang={lang} />
      </div>
      <p className="mt-2 text-gray-600">{brand.tagline[lang]}</p>

      <div className="card mt-8">
        <h1 className="text-xl font-bold">{t.loginTitle}</h1>
        <p className="mt-1 text-sm text-gray-600">{t.loginIntro}</p>
        {error === "link" && (
          <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
            {t.linkFailed}
          </p>
        )}
        <LoginForm t={t} methods={loginMethods} />
      </div>
    </main>
  );
}

import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { brand } from "@/config/brand";
import { getT } from "@/lib/i18n";
import { START_COOKIE, readStart } from "@/lib/start";
import { createClient } from "@/lib/supabase/server";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { Welcome } from "./Welcome";

export const metadata: Metadata = { title: `${brand.name}: ${brand.tagline.es}`, description: brand.tagline.es };

/** The first thing a new owner sees after tapping their invite link (/hola). */
export default async function StartPage({ searchParams }: PageProps<"/empezar">) {
  const { preview } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims && preview !== "1") redirect("/home");
  const { lang, t } = await getT();
  const { owner } = readStart((await cookies()).get(START_COOKIE)?.value);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-[max(env(safe-area-inset-top),2rem)] pb-10">
      <div className="mb-6 flex items-center justify-between">
        <span className="text-2xl font-extrabold tracking-tight text-brand">{brand.name}</span>
        <LanguageSwitch lang={lang} />
      </div>
      <Welcome t={t} lang={lang} firstName={owner.split(" ")[0]} />
    </main>
  );
}

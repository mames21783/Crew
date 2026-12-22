import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@/config/brand";
import { privacy } from "@/config/privacy";
import { PrivacyBody } from "@/components/PrivacyBody";
import { getT } from "@/lib/i18n";
import { dict } from "@/lib/dictionary";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: `Privacidad / Privacy · ${brand.name}` };

/** The privacy note. Public, so owners can read it before signing in. */
export default async function PrivacyPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  // ?lang=en or ?lang=es picks the language for a visitor with no app cookie (Twilio's reviewers get ?lang=en).
  const asked = (await searchParams).lang;
  const own = await getT();
  const lang = asked === "en" || asked === "es" ? asked : own.lang;
  const t = dict[lang];
  const n = privacy[lang];

  return (
    <main className="mx-auto max-w-2xl pb-12">
      <PageHeader title={n.title} backHref="/home" backLabel={t.back} action={<LanguageSwitch lang={lang} />} />
      <PrivacyBody lang={lang} />
      <p className="mt-8 text-center text-xs text-gray-400">
        © {new Date().getFullYear()} {brand.company} · {brand.name} ·{" "}
        <Link href={`/terms?lang=${lang}`} className="underline">{t.termsLink}</Link>
      </p>
    </main>
  );
}

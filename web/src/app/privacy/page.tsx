import type { Metadata } from "next";
import { brand } from "@/config/brand";
import { privacy } from "@/config/privacy";
import { PrivacyBody } from "@/components/PrivacyBody";
import { getT } from "@/lib/i18n";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: `Privacidad / Privacy · ${brand.name}` };

/** The privacy note. Public, so owners can read it before signing in. */
export default async function PrivacyPage() {
  const { lang, t } = await getT();
  const n = privacy[lang];

  return (
    <main className="mx-auto max-w-2xl pb-12">
      <PageHeader title={n.title} backHref="/home" backLabel={t.back} action={<LanguageSwitch lang={lang} />} />
      <PrivacyBody lang={lang} />
      <p className="mt-8 text-center text-xs text-gray-400">
        © {new Date().getFullYear()} {brand.company} · {brand.name}
      </p>
    </main>
  );
}

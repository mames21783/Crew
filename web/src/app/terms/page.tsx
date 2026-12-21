import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@/config/brand";
import { terms, termsUpdated } from "@/config/terms";
import { getT } from "@/lib/i18n";
import { dict } from "@/lib/dictionary";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: `Términos / Terms · ${brand.name}` };

/** Terms of use and the text messaging program terms. Public: Twilio's campaign review reads it. */
export default async function TermsPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  // ?lang=en or ?lang=es picks the language for a visitor with no app cookie (Twilio's reviewers get ?lang=en).
  const asked = (await searchParams).lang;
  const own = await getT();
  const lang = asked === "en" || asked === "es" ? asked : own.lang;
  const t = dict[lang];
  const n = terms[lang];
  const updated = new Date(`${termsUpdated}T12:00:00`).toLocaleDateString(lang === "es" ? "es-US" : "en-US", {
    year: "numeric", month: "long", day: "numeric",
  });

  return (
    <main className="mx-auto max-w-2xl pb-12">
      <PageHeader title={n.title} backHref="/home" backLabel={t.back} action={<LanguageSwitch lang={lang} />} />
      <article className="card mx-4">
        <p className="text-sm text-gray-500">{n.updatedLabel}: {updated}</p>
        <p className="mt-3 text-gray-700">{n.intro}</p>
        {n.sections.map((s) => (
          <section key={s.heading} className="mt-6">
            <h2 className="text-lg font-bold">{s.heading}</h2>
            {s.paragraphs?.map((p) => <p key={p} className="mt-2 text-gray-700">{p}</p>)}
            {s.bullets && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-gray-700">
                {s.bullets.map((b) => <li key={b}>{b}</li>)}
              </ul>
            )}
          </section>
        ))}
        <p className="mt-6">
          <Link href={`/privacy?lang=${lang}`} className="text-brand underline">{n.privacyLink}</Link>
        </p>
      </article>
      <p className="mt-8 text-center text-xs text-gray-400">
        © {new Date().getFullYear()} {brand.company} · {brand.name}
      </p>
    </main>
  );
}

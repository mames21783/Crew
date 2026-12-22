import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@/config/brand";
import { FEATURE_GROUPS } from "@/config/features";
import { PAID_PLANS, PLANS } from "@/config/plans";
import { EXPORT_GUIDES, OTHER_APP, SWITCH_PAGE, guideFor } from "@/config/switch";
import { getLang } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = {
  title: `Cámbiate a ${brand.name} · Switch to ${brand.name}`,
  description: "Pasa tus clientes y precios de Jobber, Housecall Pro, QuickBooks, Square o Excel a Cuadrix en minutos.",
};

/**
 * Public "switch to Cuadrix" page, for owners using another app (or a notebook).
 * /cambiate?de=jobber names their app in the headline (for ads like "Jobber en español").
 * /cambiate?lang=en shows it in English. /switch goes here in English.
 */
export default async function SwitchPage({ searchParams }: PageProps<"/cambiate">) {
  const params = await searchParams;
  const lang = params.lang === "en" ? "en" : params.lang === "es" ? "es" : await getLang();
  const from = guideFor(typeof params.de === "string" ? params.de : undefined);
  const s = SWITCH_PAGE[lang];
  const qs = (l: "es" | "en") => `?lang=${l}${from ? `&de=${from.id}` : ""}`;
  // Only what works today, straight from the plan screen's list.
  const ready = FEATURE_GROUPS.flatMap((g) => g.items).filter((f) => f.ready).slice(0, 9);
  const phoneDigits = brand.contactPhone.replace(/\D/g, "");
  const whatsapp = phoneDigits ? `https://wa.me/1${phoneDigits.slice(-10)}?text=${encodeURIComponent(s.whatsappText)}` : "";
  const money = (cents: number) => formatMoney(cents, lang).replace(/\.00$/, "");
  const guides = from ? [from, ...EXPORT_GUIDES.filter((g) => g !== from)] : EXPORT_GUIDES;

  return (
    <main className="mx-auto max-w-2xl px-4 pt-[max(env(safe-area-inset-top),1.5rem)] pb-12">
      <div className="flex items-center justify-between">
        <span className="text-2xl font-extrabold tracking-tight text-brand">{brand.name}</span>
        <div className="inline-flex rounded-full bg-black/5 p-[3px] text-[13px] font-bold" aria-label="Idioma / Language">
          {(["es", "en"] as const).map((l) => (
            <Link key={l} href={qs(l)} aria-current={lang === l ? "page" : undefined}
              className={`rounded-full px-[11px] py-[5px] ${lang === l ? "bg-white text-brand shadow-sm" : "text-gray-600"}`}>
              {l.toUpperCase()}
            </Link>
          ))}
        </div>
      </div>

      <section className="mt-6">
        <p className="text-sm font-bold tracking-wide text-brand uppercase">{s.title}</p>
        <h1 className="mt-1 text-[28px] leading-tight font-extrabold tracking-tight" data-testid="switch-hero">
          {from ? s.heroFrom.replace("{app}", from.name) : s.hero}
        </h1>
        <p className="mt-3 text-gray-700">{s.sub}</p>
        <div className="mt-4 rounded-2xl bg-accent-light p-3.5" data-testid="switch-offer">
          <p className="font-bold">{s.offer}</p>
          <p className="mt-1 text-sm text-gray-700">{s.offerFine}</p>
        </div>
        <div className="mt-5 space-y-2">
          <Link href="/demo" className="btn-primary">{s.ctaDemo}</Link>
          {whatsapp && <a href={whatsapp} className="btn-secondary" target="_blank" rel="noopener noreferrer">💬 {s.ctaWhatsapp}</a>}
          <Link href="/import" className="block pt-1 text-center text-sm font-semibold text-brand">{s.ctaImport}</Link>
        </div>
      </section>

      <section className="card mt-6">
        <h2 className="text-lg font-bold">{s.stepsTitle}</h2>
        <ol className="mt-3 space-y-3">
          {s.steps.map((step, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand font-bold text-white">{i + 1}</span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 rounded-xl bg-brand-light px-3 py-2 text-sm font-semibold text-brand-dark">🤝 {s.help}</p>
      </section>

      <section className="mt-6">
        <h2 className="section-title">{s.whyTitle}</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {ready.map((f) => (
            <li key={f.en} className="card flex gap-3">
              <span className="text-xl" aria-hidden="true">{f.emoji}</span>
              <span>
                <span className="block font-semibold">{f[lang]}</span>
                <span className="block text-sm text-muted">{lang === "es" ? f.whyEs : f.whyEn}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6">
        <h2 className="section-title">{s.plansTitle}</h2>
        <div className="grid grid-cols-3 gap-2">
          {PAID_PLANS.map((p) => (
            <div key={p} className="card text-center">
              <p className="text-sm font-bold">{PLANS[p][lang]}</p>
              <p className="mt-1 text-xl font-extrabold text-brand tabular-nums">{money(PLANS[p].priceCents)}<span className="text-xs font-semibold text-muted">{s.perMonth}</span></p>
              <p className="mt-1 text-xs text-muted">{lang === "es" ? PLANS[p].forEs : PLANS[p].forEn}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6" id="como">
        <h2 className="section-title">{s.howTitle}</h2>
        <div className="space-y-2">
          {guides.map((g) => (
            <details key={g.id} className="card group" open={g === from || undefined}>
              <summary className="cursor-pointer list-none font-semibold">
                <span className="mr-1 inline-block transition-transform group-open:rotate-90">›</span> {(lang === "es" && g.nameEs) || g.name}
              </summary>
              <p className="mt-2 text-xs font-bold text-muted uppercase">{s.customersLabel}</p>
              <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">{g.customers.map((x, i) => <li key={i}>{x[lang]}</li>)}</ol>
              {g.prices && (
                <>
                  <p className="mt-3 text-xs font-bold text-muted uppercase">{s.pricesLabel}</p>
                  <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">{g.prices.map((x, i) => <li key={i}>{x[lang]}</li>)}</ol>
                </>
              )}
            </details>
          ))}
          <p className="px-1 text-sm text-muted">{OTHER_APP[lang]}</p>
        </div>
      </section>

      <section className="mt-6 space-y-2 text-sm text-gray-700">
        <p>✅ {s.keepOld}</p>
        <p>🔒 {s.yourData} <Link href="/privacy" className="text-brand underline">{lang === "es" ? "Privacidad" : "Privacy"}</Link></p>
      </section>

      <div className="mt-6">
        <Link href="/demo" className="btn-primary">{s.ctaDemo}</Link>
      </div>

      <p className="mt-8 text-xs text-gray-400">{s.trademarks}</p>
      <p className="mt-3 text-center text-xs text-gray-400">© {new Date().getFullYear()} {brand.company} · {brand.name}</p>
    </main>
  );
}

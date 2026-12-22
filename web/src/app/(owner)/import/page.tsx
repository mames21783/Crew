import { getT } from "@/lib/i18n";
import { requireBusiness } from "@/lib/data";
import { PACKS } from "@/lib/packs";
import { PageHeader } from "@/components/PageHeader";
import { EXPORT_GUIDES, OTHER_APP } from "@/config/switch";
import { ImportFlow } from "./ImportFlow";

/** Clientes → Importar: bring customers or a price list over from another app or a file. */
export default async function ImportPage({ searchParams }: PageProps<"/import">) {
  const { que } = await searchParams;
  const { business } = await requireBusiness();
  const { t, lang } = await getT();
  const ownTrades: string[] = business.trades;
  const own = PACKS.filter((p) => ownTrades.includes(p.trade));
  const packs = [...own, ...PACKS.filter((p) => !own.includes(p))].map((p) => ({ id: p.id, name: p[lang] }));
  const back = que === "precios" ? "/settings/prices" : "/customers";

  return (
    <main className="pb-10">
      <PageHeader title={t.importTitle} backHref={back} backLabel={t.back} />
      <ImportFlow t={t} lang={lang} packs={packs} startKind={que === "precios" ? "prices" : "customers"} />

      <section className="mx-4 mt-6">
        <h2 className="section-title">{t.importHowTitle}</h2>
        <div className="space-y-2">
          {EXPORT_GUIDES.map((g) => (
            <details key={g.id} className="card group">
              <summary className="cursor-pointer list-none font-semibold">
                <span className="mr-1 inline-block transition-transform group-open:rotate-90">›</span> {(lang === "es" && g.nameEs) || g.name}
              </summary>
              <p className="mt-2 text-xs font-bold text-muted uppercase">{t.importHowCustomers}</p>
              <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">
                {g.customers.map((s, i) => <li key={i}>{s[lang]}</li>)}
              </ol>
              {g.prices && (
                <>
                  <p className="mt-3 text-xs font-bold text-muted uppercase">{t.importHowPrices}</p>
                  <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">
                    {g.prices.map((s, i) => <li key={i}>{s[lang]}</li>)}
                  </ol>
                </>
              )}
            </details>
          ))}
          <p className="px-1 text-sm text-muted">{OTHER_APP[lang]}</p>
        </div>
      </section>
    </main>
  );
}

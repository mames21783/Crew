import { requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { PACKS, materialPrice, ruleValue, type Pack } from "@/lib/packs";
import { PageHeader } from "@/components/PageHeader";
import { savePrices } from "./actions";

export default async function PricesPage({ searchParams }: PageProps<"/settings/prices">) {
  const { saved, error } = await searchParams;
  const { business } = await requireBusiness();
  const { t, lang } = await getT();
  const book = business.price_book;
  const saved_ = business.calc_settings;
  const ownTrades: string[] = business.trades;
  // The business's own trades first; the rest are folded away.
  const own = PACKS.filter((p) => ownTrades.includes(p.trade));
  const others = PACKS.filter((p) => !ownTrades.includes(p.trade));
  const section = (pack: Pack) => (
    <section key={pack.id} className="card">
      <h2 className="mb-2 text-[17px] font-bold">{pack[lang]}</h2>
      <ul className="divide-y divide-line">
        {Object.entries(pack.materials).map(([key, material]) => {
          const own = typeof book[key] === "number";
          return (
            <li key={key} className="flex items-center gap-3 py-2">
              <label htmlFor={`price_${key}`} className="min-w-0 flex-1 text-sm">
                {material[lang]}
                {!own && <span className="ml-1.5 rounded-full bg-accent-light px-1.5 py-0.5 text-[10.5px] font-bold text-amber-800">{t.startingPrice}</span>}
              </label>
              <span className="text-muted">$</span>
              <input id={`price_${key}`} name={`price_${key}`} inputMode="decimal"
                defaultValue={(materialPrice(key, book) / 100).toFixed(2)}
                className="w-24 rounded-[10px] border border-line px-2 py-2 text-right font-bold tabular-nums focus:border-brand focus:outline-none" />
            </li>
          );
        })}
      </ul>
      {Object.keys(pack.settings).length > 0 && (
        <>
          <h3 className="mb-1 mt-4 text-sm font-bold text-muted">{t.measures}</h3>
          <ul className="divide-y divide-line">
            {Object.entries(pack.settings).map(([key, setting]) => (
              <li key={key} className="flex items-center gap-3 py-2">
                <label htmlFor={`setting_${key}`} className="min-w-0 flex-1 text-sm">{setting[lang]}</label>
                <input id={`setting_${key}`} name={`setting_${key}`} inputMode="decimal"
                  defaultValue={ruleValue(pack, key, saved_)}
                  className="w-20 rounded-[10px] border border-line px-2 py-2 text-right font-bold tabular-nums focus:border-brand focus:outline-none" />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );

  return (
    <main className="pb-6">
      <PageHeader title={t.pricesTitle} backHref="/settings" backLabel={t.back} />
      <form action={savePrices} className="space-y-4 px-4">
        <p className="text-sm text-muted">{t.pricesIntro}</p>
        {saved && <p role="status" className="rounded-xl bg-brand-light px-3 py-2 text-sm font-semibold text-brand-dark">✓ {t.pricesSaved}</p>}
        {error && <p role="alert" className="text-sm font-medium text-red-600">{t.errorGeneric}</p>}

        {own.map(section)}
        {others.length > 0 && (own.length > 0 ? (
          <details>
            <summary className="cursor-pointer py-2 font-bold text-brand">{t.calcMoreTrades}</summary>
            <div className="mt-2 space-y-4">{others.map(section)}</div>
          </details>
        ) : others.map(section))}

        <button className="btn-primary">{t.save}</button>
      </form>
    </main>
  );
}

import { requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { MATERIALS, MATERIAL_KEYS, SETTING_DEFAULTS, priceOf, resolveSettings, type SettingKey } from "@/lib/calculators";
import { PageHeader } from "@/components/PageHeader";
import { savePrices } from "./actions";

export default async function PricesPage({ searchParams }: PageProps<"/settings/prices">) {
  const { saved, error } = await searchParams;
  const { business } = await requireBusiness();
  const { t, lang } = await getT();
  const book = business.price_book;
  const settings = resolveSettings(business.calc_settings);
  const groups = [
    ["fencing", t.groupFencing],
    ["painting", t.groupPainting],
  ] as const;

  return (
    <main className="pb-6">
      <PageHeader title={t.pricesTitle} backHref="/settings" backLabel={t.back} />
      <form action={savePrices} className="space-y-4 px-4">
        <p className="text-sm text-muted">{t.pricesIntro}</p>
        {saved && <p role="status" className="rounded-xl bg-brand-light px-3 py-2 text-sm font-semibold text-brand-dark">✓ {t.pricesSaved}</p>}
        {error && <p role="alert" className="text-sm font-medium text-red-600">{t.errorGeneric}</p>}

        {groups.map(([group, label]) => (
          <section key={group} className="card">
            <h2 className="mb-2 text-[17px] font-bold">{label}</h2>
            <ul className="divide-y divide-line">
              {MATERIAL_KEYS.filter((k) => MATERIALS[k].group === group).map((key) => {
                const own = typeof book[key] === "number";
                return (
                  <li key={key} className="flex items-center gap-3 py-2">
                    <label htmlFor={`price_${key}`} className="min-w-0 flex-1 text-sm">
                      {lang === "es" ? MATERIALS[key].es : MATERIALS[key].en}
                      {!own && <span className="ml-1.5 rounded-full bg-accent-light px-1.5 py-0.5 text-[10.5px] font-bold text-amber-800">{t.startingPrice}</span>}
                    </label>
                    <span className="text-muted">$</span>
                    <input id={`price_${key}`} name={`price_${key}`} inputMode="decimal"
                      defaultValue={(priceOf(key, book) / 100).toFixed(2)}
                      className="w-24 rounded-[10px] border border-line px-2 py-2 text-right font-bold tabular-nums focus:border-brand focus:outline-none" />
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

        <section className="card">
          <h2 className="mb-2 text-[17px] font-bold">{t.measures}</h2>
          <ul className="divide-y divide-line">
            {(Object.keys(SETTING_DEFAULTS) as SettingKey[]).map((key) => (
              <li key={key} className="flex items-center gap-3 py-2">
                <label htmlFor={`setting_${key}`} className="min-w-0 flex-1 text-sm">{t.settingNames[key]}</label>
                <input id={`setting_${key}`} name={`setting_${key}`} inputMode="decimal" defaultValue={settings[key]}
                  className="w-20 rounded-[10px] border border-line px-2 py-2 text-right font-bold tabular-nums focus:border-brand focus:outline-none" />
              </li>
            ))}
          </ul>
        </section>

        <button className="btn-primary">{t.save}</button>
      </form>
    </main>
  );
}

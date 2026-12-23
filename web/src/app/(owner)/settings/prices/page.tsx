import { requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { PACKS, materialPrice, ruleValue, type Pack } from "@/lib/packs";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { savePrices } from "./actions";

export default async function PricesPage({ searchParams }: PageProps<"/settings/prices">) {
  const { saved, error, custom, at } = await searchParams;
  const { business } = await requireBusiness();
  const { t, lang } = await getT();
  const book = business.price_book;
  const saved_ = business.calc_settings;
  const ownTrades: string[] = business.trades;
  // The business's own trades first; the rest are folded away.
  const own = PACKS.filter((p) => ownTrades.includes(p.trade));
  const others = PACKS.filter((p) => !ownTrades.includes(p.trade));
  const customItems = business.custom_items;
  const customNote = (packId: string) => {
    if (typeof custom !== "string" || (at || "") !== packId) return null;
    const text = { added: t.customAdded, removed: t.customRemoved, missing: t.customNeedName, notready: t.customNotReady, full: t.customFull }[custom];
    if (!text) return null;
    const ok = custom === "added" || custom === "removed";
    return <p role={ok ? "status" : "alert"} className={`rounded-xl px-3 py-2 text-sm font-semibold ${ok ? "bg-brand-light text-brand-dark" : "bg-amber-50 text-amber-900"}`}>{ok ? "✓ " : ""}{text}</p>;
  };
  const input = "rounded-[10px] border border-line px-2 py-2 focus:border-brand focus:outline-none";
  const kindSelect = (name: string, value: string, label: string) => (
    <select name={name} defaultValue={value} aria-label={label} className={`${input} bg-white text-sm`}>
      <option value="material">{t.kindMaterial}</option>
      <option value="labor">{t.kindLabor}</option>
      <option value="other">{t.kindOther}</option>
    </select>
  );
  const customSection = (pack: Pack) => {
    const mine = customItems.filter((i) => i.pack === pack.id);
    return (
      <div className="mt-4 space-y-3">
        {customNote(pack.id)}
        {mine.length > 0 && (
          <>
            <h3 className="text-sm font-bold text-muted">{t.customTitle}</h3>
            <ul className="divide-y divide-line">
              {mine.map((item) => (
                <li key={item.id} className="space-y-2 py-2" data-custom-item={item.name}>
                  <div className="flex items-center gap-2">
                    <input name={`ci_${item.id}_name`} defaultValue={item.name} aria-label={t.customName} maxLength={80}
                      className={`${input} min-w-0 flex-1 text-sm font-semibold`} />
                    <button name="remove" value={item.id} className="shrink-0 rounded-[10px] border border-line px-2.5 py-2 text-xs font-bold text-red-700">
                      {t.customRemove}
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input name={`ci_${item.id}_unit`} defaultValue={item.unit} aria-label={t.customUnit} placeholder={t.customUnitPh} maxLength={20}
                      className={`${input} w-24 text-sm`} />
                    {kindSelect(`ci_${item.id}_kind`, item.kind, `${item.name}: ${t.kindMaterial} / ${t.kindLabor}`)}
                    <span className="ml-auto text-muted">$</span>
                    <input name={`ci_${item.id}_price`} inputMode="decimal" aria-label={`${item.name}: ${t.customPrice}`}
                      defaultValue={(item.cents / 100).toFixed(2)} className={`${input} w-24 text-right font-bold tabular-nums`} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        <fieldset className="space-y-2 rounded-xl border border-dashed border-brand/40 bg-brand-light/30 p-3">
          <legend className="px-1 text-sm font-bold text-brand-dark">+ {t.customAddTitle}</legend>
          <input name={`new_${pack.id}_name`} aria-label={`${pack[lang]}: ${t.customName}`} placeholder={t.customNamePh} maxLength={80}
            className={`${input} w-full bg-white text-sm`} />
          <div className="flex items-center gap-2">
            <input name={`new_${pack.id}_unit`} aria-label={`${pack[lang]}: ${t.customUnit}`} placeholder={t.customUnitPh} maxLength={20}
              className={`${input} w-24 bg-white text-sm`} />
            {kindSelect(`new_${pack.id}_kind`, "material", `${pack[lang]}: ${t.kindMaterial} / ${t.kindLabor}`)}
            <span className="ml-auto text-muted">$</span>
            <input name={`new_${pack.id}_price`} inputMode="decimal" aria-label={`${pack[lang]}: ${t.customPrice}`} placeholder="0.00"
              className={`${input} w-24 bg-white text-right font-bold tabular-nums`} />
          </div>
          <button name="add" value={pack.id} className="w-full rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white active:opacity-80">
            + {t.customAdd}
          </button>
        </fieldset>
      </div>
    );
  };
  const section = (pack: Pack) => (
    <section key={pack.id} id={`pack-${pack.id}`} className="card scroll-mt-4">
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
      {customSection(pack)}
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
      <PageHeader title={t.pricesTitle} backHref="/settings?open=business" backLabel={t.back} />
      <form action={savePrices} className="space-y-4 px-4">
        {/* First in the form, so Enter in any box saves, and never "Remove". */}
        <button type="submit" tabIndex={-1} aria-hidden="true" className="absolute h-0 w-0 overflow-hidden opacity-0" />
        <p className="text-sm text-muted">{t.pricesIntro}</p>
        <Link href="/import?que=precios" className="block text-sm font-semibold text-brand" data-testid="import-prices-link">📥 {t.importLink}</Link>
        {saved && <p role="status" className="rounded-xl bg-brand-light px-3 py-2 text-sm font-semibold text-brand-dark">✓ {t.pricesSaved}</p>}
        {error && <p role="alert" className="text-sm font-medium text-red-600">{t.errorGeneric}</p>}

        {own.map(section)}
        {others.length > 0 && (own.length > 0 ? (
          <details open={others.some((p) => p.id === at) || undefined}>
            <summary className="cursor-pointer py-2 font-bold text-brand">{t.calcMoreTrades}</summary>
            <div className="mt-2 space-y-4">{others.map(section)}</div>
          </details>
        ) : others.map(section))}

        <button className="btn-primary">{t.save}</button>
      </form>
    </main>
  );
}

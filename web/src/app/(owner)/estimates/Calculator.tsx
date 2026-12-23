"use client";

import { useState } from "react";
import Link from "next/link";
import type { Dict, Lang } from "@/lib/dictionary";
import { formatMoney } from "@/lib/money";
import {
  MATERIALS,
  PACKS,
  fieldVisible,
  runPack,
  type Field,
  type PriceBook,
  type Settings,
  type TakeoffLine,
  type Values,
} from "@/lib/packs";
import { customLabel, customLine, findCustom, type CustomItem } from "@/lib/custom-items";

/** The name of a calculator line: a pack material, or one of the owner's own items. */
export function lineName(key: string, lang: Lang, custom: CustomItem[]): string {
  const own = findCustom(key, custom);
  return own ? customLabel(own) : (MATERIALS[key]?.[lang] ?? key);
}

function FieldInput({ field, lang, value, onChange }: {
  field: Field;
  lang: Lang;
  value: Values[string];
  onChange: (v: string | boolean) => void;
}) {
  const id = `calc-${field.id}`;
  const label = field[lang];
  if (field.type === "check") {
    return (
      <label className="flex items-center gap-2 text-sm font-medium">
        <input id={id} type="checkbox" className="h-5 w-5 accent-brand"
          checked={value === undefined ? field.value : value === true}
          onChange={(e) => onChange(e.target.checked)} />
        {label}
      </label>
    );
  }
  if (field.type === "choice") {
    return (
      <div>
        <label htmlFor={id} className="text-xs font-semibold text-muted">{label}</label>
        <select id={id} className="field-input mt-1 px-2 py-2" value={String(value ?? field.value)}
          onChange={(e) => onChange(e.target.value)}>
          {field.options.map((o) => <option key={o.value} value={o.value}>{o[lang]}</option>)}
        </select>
      </div>
    );
  }
  return (
    <div>
      <label htmlFor={id} className="text-xs font-semibold text-muted">{label}</label>
      <input id={id} inputMode="decimal" className="field-input mt-1 px-2 py-2"
        value={value === undefined ? (field.value ?? "") : String(value ?? "")}
        placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)}
        // Enter here shouldn't save the whole estimate.
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
      {field.help && <p className="mt-1 text-xs text-muted">{field.help[lang]}</p>}
    </div>
  );
}

/** Measurements in, priced materials out, added to the estimate with one tap. */
export function Calculator({ t, lang, prices, settings, trades, customItems = [], onAdd, alreadyOn }: {
  t: Dict;
  lang: Lang;
  prices: PriceBook;
  settings: Settings;
  trades: string[];
  /** The owner's own items, shown under the calculator they were added to. */
  customItems?: CustomItem[];
  /** `replace` swaps out lines this calculator put on the estimate before. */
  onAdd: (lines: TakeoffLine[], packId: string, replace: boolean) => void;
  /** True when this calculator's lines are already on the estimate. */
  alreadyOn: (packId: string, lines: TakeoffLine[]) => boolean;
}) {
  // The business's own trades first.
  const packs = [...PACKS].sort((a, b) => Number(trades.includes(b.trade)) - Number(trades.includes(a.trade)));
  const [open, setOpen] = useState(false);
  const [packId, setPackId] = useState(packs[0].id);
  const [showAll, setShowAll] = useState(false);
  const [values, setValues] = useState<Record<string, Values>>({});
  /** How many of each of the owner's own items, by item id. */
  const [counts, setCounts] = useState<Record<string, string>>({});

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}
        className="flex w-full items-center justify-center gap-2 rounded-[14px] bg-brand-light px-4 py-3 font-bold text-brand-dark active:opacity-80">
        🧮 {t.calcOpen}
      </button>
    );
  }

  const pack = packs.find((p) => p.id === packId) ?? packs[0];
  // Chips for the business's own trades; the rest behind "Other trades".
  const own = packs.filter((p) => trades.includes(p.trade));
  const packValues = values[pack.id] ?? {};
  const setValue = (id: string, v: string | boolean) =>
    setValues((all) => ({ ...all, [pack.id]: { ...all[pack.id], [id]: v } }));
  const result = runPack(pack, packValues, settings, prices);
  const mine = customItems.filter((i) => i.pack === pack.id);
  const ownLines = mine
    .map((i) => customLine(i, Number(String(counts[i.id] ?? "").replace(",", "."))))
    .filter((l): l is TakeoffLine => l !== null);
  const lines = [...result.lines, ...ownLines];
  const total = lines.reduce((sum, l) => sum + Math.round(l.quantity * l.unit_price_cents), 0);
  const shown = pack.fields.filter((f) => fieldVisible(pack, f, packValues));
  const checks = shown.filter((f) => f.type === "check");
  const others = shown.filter((f) => f.type !== "check");

  return (
    <section className="card space-y-3 border-brand/40" aria-label={t.calcOpen}>
      <div className="flex items-center justify-between">
        <h3 className="font-bold">🧮 {t.calcOpen}</h3>
        <button type="button" onClick={() => setOpen(false)} className="text-sm font-semibold text-muted">{t.calcClose}</button>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist">
        {(showAll || own.length === 0 ? packs : packs.filter((p) => own.includes(p) || p.id === pack.id)).map((p) => (
          <button key={p.id} type="button" role="tab" aria-selected={p.id === pack.id} onClick={() => setPackId(p.id)}
            className={`rounded-full px-3 py-[7px] text-[13px] font-bold ${p.id === pack.id ? "bg-brand text-white" : "bg-[#eef1ef] text-muted"}`}>
            {p[lang]}
          </button>
        ))}
        {!showAll && own.length > 0 && own.length < packs.length && (
          <button type="button" onClick={() => setShowAll(true)}
            className="rounded-full border border-line px-3 py-[7px] text-[13px] font-bold text-muted">
            + {t.calcMoreTrades}
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {others.map((f) => (
          <div key={f.id} className={f.type === "number" && f.value === null ? "col-span-2" : undefined}>
            <FieldInput field={f} lang={lang} value={packValues[f.id]} onChange={(v) => setValue(f.id, v)} />
          </div>
        ))}
      </div>
      {checks.length > 0 && (
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {checks.map((f) => (
            <FieldInput key={f.id} field={f} lang={lang} value={packValues[f.id]} onChange={(v) => setValue(f.id, v)} />
          ))}
        </div>
      )}

      {mine.length > 0 ? (
        <div className="space-y-2 rounded-xl border border-line p-3">
          <p className="text-sm font-bold">{t.customCalcTitle}</p>
          <p className="text-xs text-muted">{t.customCalcHelp}</p>
          <ul className="space-y-2">
            {mine.map((i) => (
              <li key={i.id} className="flex items-center gap-2 text-sm">
                <label htmlFor={`own-${i.id}`} className="min-w-0 flex-1">
                  {i.name}
                  <span className="block text-xs text-muted">{formatMoney(i.cents, lang)}{i.unit ? ` / ${i.unit}` : ""}</span>
                </label>
                <input id={`own-${i.id}`} inputMode="decimal" placeholder="0" className="field-input w-20 px-2 py-2 text-right"
                  value={counts[i.id] ?? ""} onChange={(e) => setCounts((c) => ({ ...c, [i.id]: e.target.value }))}
                  onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <Link href={`/settings/prices?at=${pack.id}#pack-${pack.id}`} target="_blank" className="block text-xs font-semibold text-brand">+ {t.customCalcEmpty}</Link>
      )}

      {lines.length === 0 ? (
        <p className="text-sm text-muted">{t.calcEmpty}</p>
      ) : (
        <>
          <p className="rounded-xl bg-brand-light px-3 py-2 text-sm font-semibold text-brand-dark" aria-live="polite">{result.lines.length > 0 ? result.summary[lang] : t.customCalcTitle}</p>
          {result.assumed?.map((a) => <p key={a.en} className="text-xs text-muted">{a[lang]}</p>)}
          <ul className="divide-y divide-line" aria-live="polite">
            {lines.map((l) => (
              <li key={l.key + l.why.en} className="flex gap-2 py-2 text-sm">
                <span className="w-12 shrink-0 font-bold tabular-nums">{l.quantity}</span>
                <span className="min-w-0 flex-1">
                  {lineName(l.key, lang, customItems)}
                  <span className="block text-xs text-muted">{l.why[lang]}</span>
                </span>
                <span className="font-semibold tabular-nums">{formatMoney(Math.round(l.quantity * l.unit_price_cents), lang)}</span>
              </li>
            ))}
          </ul>
          <div className="flex justify-between font-bold">
            <span>{t.calcTotal}</span>
            <span className="tabular-nums">{formatMoney(total, lang)}</span>
          </div>
          <Link href="/settings/prices" target="_blank" className="block text-xs font-semibold text-brand">{t.pricesLink} →</Link>
          {alreadyOn(pack.id, lines) ? (
            <div className="space-y-2 rounded-xl bg-amber-50 p-3">
              <p className="text-sm font-semibold text-amber-900">{t.calcAlready}</p>
              <button type="button" className="btn-primary" onClick={() => { onAdd(lines, pack.id, true); setOpen(false); }}>
                {t.calcReplace}
              </button>
              <button type="button" className="btn-secondary" onClick={() => { onAdd(lines, pack.id, false); setOpen(false); }}>
                {t.calcAddAgain}
              </button>
            </div>
          ) : (
            <button type="button" className="btn-primary" onClick={() => { onAdd(lines, pack.id, false); setOpen(false); }}>
              {t.addToEstimate}
            </button>
          )}
        </>
      )}
    </section>
  );
}

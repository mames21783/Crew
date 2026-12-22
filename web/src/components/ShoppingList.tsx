"use client";

import { useEffect, useMemo, useState } from "react";
import { formatQty, shoppingText, type Lang, type ShopLine } from "@/lib/shopping";

type Labels = {
  forStore: string; forCrew: string; addAddress: string; send: string; whatsapp: string; text: string; email: string;
  copy: string; copied: string; got: string; total: string; empty: string; subject: string;
};

/**
 * A materials checklist: tap a line when it's in the cart (remembered on this phone),
 * and send the list to the store or a helper in English or Spanish from your own phone.
 */
export function ShoppingList({ lines, business, job, address, appLang, storageKey, money, total, labels }: {
  lines: ShopLine[];
  business: string;
  job: string;
  address: string;
  appLang: Lang;
  storageKey: string;
  /** Formatted cost of each line and of all of them, for the owner only. */
  money?: string[];
  total?: string;
  labels: Labels;
}) {
  const [lang, setLang] = useState<Lang>("en");
  const [withAddress, setWithAddress] = useState(false);
  const [got, setGot] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from this phone after the first paint
      if (Array.isArray(saved)) setGot(saved.filter((k) => typeof k === "string"));
    } catch { /* nothing saved */ }
  }, [storageKey]);

  const toggle = (key: string) => {
    const next = got.includes(key) ? got.filter((k) => k !== key) : [...got, key];
    setGot(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* private mode */ }
  };

  const body = useMemo(() => shoppingText(lines, lang, { business, job, address: withAddress ? address : "" }), [lines, lang, business, job, address, withAddress]);
  if (!lines.length) return <p className="card text-sm text-muted">{labels.empty}</p>;
  const enc = encodeURIComponent(body);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard blocked */ }
  };

  return (
    <div className="space-y-4">
      <ul className="card divide-y divide-line p-0" data-testid="shopping-list">
        {lines.map((l, i) => {
          const done = got.includes(l.key);
          return (
            <li key={l.key}>
              <label className="flex items-center gap-3 px-4 py-3">
                <input type="checkbox" checked={done} onChange={() => toggle(l.key)} className="h-6 w-6 shrink-0 accent-brand" />
                <span className={`min-w-0 flex-1 ${done ? "text-muted line-through" : ""}`}>
                  <span className="font-semibold tabular-nums">{formatQty(l.quantity, appLang)} ×</span> {l[appLang]}
                  {appLang !== "en" && <span className="block text-xs text-muted">{l.en}</span>}
                </span>
                {money?.[i] && <span className="shrink-0 text-sm tabular-nums text-muted">{money[i]}</span>}
              </label>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-muted" data-testid="shopping-progress">✓ {got.filter((k) => lines.some((l) => l.key === k)).length}/{lines.length} {labels.got}
        {total && <span className="float-right font-semibold text-ink">{labels.total}: {total}</span>}
      </p>

      <section className="card space-y-3">
        <h2 className="font-bold">📤 {labels.send}</h2>
        <div className="grid grid-cols-2 gap-2" role="group">
          {(["en", "es"] as const).map((l) => (
            <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l}
              className={lang === l ? "btn-primary" : "btn-secondary"}>{l === "en" ? labels.forStore : labels.forCrew}</button>
          ))}
        </div>
        {address && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={withAddress} onChange={(e) => setWithAddress(e.target.checked)} className="h-5 w-5 accent-brand" />
            {labels.addAddress}
          </label>
        )}
        <pre className="whitespace-pre-wrap rounded-xl bg-page px-3 py-2 font-sans text-sm" data-testid="shopping-text">{body}</pre>
        <div className="grid grid-cols-2 gap-2">
          <a href={`https://wa.me/?text=${enc}`} target="_blank" rel="noreferrer" className="btn-secondary">💬 {labels.whatsapp}</a>
          <a href={`sms:?&body=${enc}`} className="btn-secondary">📱 {labels.text}</a>
          <a href={`mailto:?subject=${encodeURIComponent(labels.subject)}&body=${enc}`} className="btn-secondary">✉️ {labels.email}</a>
          <button type="button" onClick={copy} className="btn-secondary">{copied ? `✓ ${labels.copied}` : `📋 ${labels.copy}`}</button>
        </div>
      </section>
    </div>
  );
}

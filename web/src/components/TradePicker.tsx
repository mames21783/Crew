"use client";

import { useEffect, useRef, useState } from "react";
import { TRADES, TRADE_INFO, tradesByName } from "@/config/trades";
import { TradeIcon } from "@/components/TradeIcon";
import type { Dict, Lang } from "@/lib/dictionary";

/**
 * One closed box with the owner's trades. It opens into the whole list, to check off the ones they
 * do. The checkboxes are named "trades" and are sent with the form even while the list is closed.
 */
export function TradePicker({ t, lang, selected, required = false }: { t: Dict; lang: Lang; selected: string[]; required?: boolean }) {
  const [picked, setPicked] = useState<string[]>(selected);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  const list = tradesByName(lang);
  const all = picked.length === TRADES.length;
  const names = all ? t.tradesAll : list.filter((v) => picked.includes(v)).map((v) => TRADE_INFO[v][lang]).join(", ");
  const toggle = (value: string) =>
    setPicked((p) => (p.includes(value) ? p.filter((v) => v !== value) : [...p, value]));

  // Lets the form (CheckedForm) know the box is filled in now.
  useEffect(() => {
    box.current?.dispatchEvent(new Event("change", { bubbles: true }));
  }, [names]);

  return (
    <div>
      <div className="relative">
        {/* A box, not a button, so a refused save can point at it like any other. "search" keeps Talk away from it. */}
        <input ref={box} id="trades-box" type="search" readOnly required={required} role="combobox" aria-expanded={open} aria-controls="trades-list"
          value={names} placeholder={t.tradesPick} data-testid="trades-open" onClick={() => setOpen((o) => !o)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            setOpen((o) => !o);
          }}
          className="field-input cursor-pointer appearance-none truncate pr-11 font-semibold" />
        <span className={`pointer-events-none absolute inset-y-0 right-4 grid place-items-center text-xl text-brand ${open ? "rotate-180" : ""}`} aria-hidden="true">▾</span>
      </div>
      <div id="trades-list" hidden={!open} className="mt-2 rounded-xl border border-line bg-white" data-testid="trades-list">
        <div className="max-h-[50dvh] divide-y divide-line overflow-y-auto">
          {list.map((value) => (
            <label key={value} className="flex min-h-13 items-center gap-3 px-3.5 py-2.5 has-[:checked]:bg-brand-light">
              <input type="checkbox" name="trades" value={value} className="h-6 w-6 shrink-0 accent-brand"
                checked={picked.includes(value)} onChange={() => toggle(value)} />
              <TradeIcon trade={value} className="h-7 w-7 shrink-0 text-brand-dark" />
              <span className="flex-1 text-[16px] font-medium">{TRADE_INFO[value][lang]}</span>
            </label>
          ))}
        </div>
        <div className="flex gap-2 border-t border-line p-2.5">
          <button type="button" onClick={() => setPicked(all ? [] : [...TRADES])} className="btn-secondary flex-1 py-3 text-sm">
            {all ? t.tradesClear : t.tradesDoAll}
          </button>
          <button type="button" onClick={() => setOpen(false)} data-testid="trades-done" className="btn-primary flex-1 py-3">{t.tradesDone}</button>
        </div>
      </div>
      {!open && !all && picked.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-hidden="true">
          {list.filter((v) => picked.includes(v)).map((v) => (
            <li key={v} className="flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1.5 text-sm font-semibold text-brand-dark">
              <TradeIcon trade={v} className="h-5 w-5 shrink-0" />
              {TRADE_INFO[v][lang]}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { TRADES, TRADE_INFO } from "@/config/trades";
import type { Lang } from "@/lib/dictionary";

/** Checkboxes named "trades", one per kind of work, with a select-all button for handymen. */
export function TradePicker({ lang, selected }: { lang: Lang; selected: string[] }) {
  const [picked, setPicked] = useState<string[]>(selected);
  const all = picked.length === TRADES.length;
  const toggle = (value: string) =>
    setPicked((p) => (p.includes(value) ? p.filter((v) => v !== value) : [...p, value]));
  return (
    <div className="space-y-2">
      <button type="button" onClick={() => setPicked(all ? [] : [...TRADES])}
        className="rounded-full border border-brand/40 bg-white px-4 py-2 text-sm font-semibold text-brand-dark active:bg-brand-light">
        {all
          ? lang === "es" ? "Quitar todos" : "Clear all"
          : lang === "es" ? "✅ Seleccionar todos (hago de todo)" : "✅ Select all (I do a bit of everything)"}
      </button>
      <div className="grid grid-cols-2 gap-2">
        {TRADES.map((value) => (
          <label key={value}
            className="flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 py-3 has-[:checked]:border-brand has-[:checked]:bg-brand-light">
            <input type="checkbox" name="trades" value={value} className="accent-brand"
              checked={picked.includes(value)} onChange={() => toggle(value)} />
            <span aria-hidden="true">{TRADE_INFO[value].emoji}</span>
            <span className="text-sm font-medium leading-tight">{TRADE_INFO[value][lang]}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

import { TRADES, TRADE_INFO } from "@/config/trades";
import type { Lang } from "@/lib/dictionary";

/** Checkboxes named "trades", one per kind of work. */
export function TradePicker({ lang, selected }: { lang: Lang; selected: string[] }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {TRADES.map((value) => (
        <label key={value}
          className="flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 py-3 has-[:checked]:border-brand has-[:checked]:bg-brand-light">
          <input type="checkbox" name="trades" value={value} className="accent-brand"
            defaultChecked={selected.includes(value)} />
          <span aria-hidden="true">{TRADE_INFO[value].emoji}</span>
          <span className="text-sm font-medium leading-tight">{TRADE_INFO[value][lang]}</span>
        </label>
      ))}
    </div>
  );
}

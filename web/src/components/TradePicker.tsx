import type { Dict } from "@/lib/dictionary";
import { TRADES, type TradeKey } from "@/config/trades";

export function tradeLabel(t: Dict, trade: TradeKey) {
  return {
    landscaping: t.tradeLandscaping,
    cleaning: t.tradeCleaning,
    painting: t.tradePainting,
    construction: t.tradeConstruction,
    fencing: t.tradeFencing,
    other: t.tradeOther,
  }[trade];
}

/** Checkboxes named "trades", one per kind of work. */
export function TradePicker({ t, selected }: { t: Dict; selected: string[] }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {TRADES.map((value) => (
        <label key={value}
          className="flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 py-3 has-[:checked]:border-brand has-[:checked]:bg-brand-light">
          <input type="checkbox" name="trades" value={value} className="accent-brand"
            defaultChecked={selected.includes(value)} />
          <span className="text-sm font-medium">{tradeLabel(t, value)}</span>
        </label>
      ))}
    </div>
  );
}

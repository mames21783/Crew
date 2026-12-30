import { TRADE_ICONS } from "@/config/trade-icons";
import type { TradeKey } from "@/config/trades";

/** The drawing for one trade. Always shown next to the trade's name, so screen readers skip it. */
export function TradeIcon({ trade, className }: { trade: TradeKey; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"
      className={className} aria-hidden="true">
      {TRADE_ICONS[trade].map((d) => <path key={d} d={d} />)}
    </svg>
  );
}

/**
 * The symbol beside the business name while the owner has no logo: their trade, or a toolbox when
 * they do several. Before the business is known it is Cuadrix's own leaf.
 */
export function BusinessSymbol({ trades, className, size }: { trades?: TradeKey[]; className: string; size: string }) {
  const trade = trades?.length === 1 && trades[0] !== "other" ? trades[0] : "handyman";
  return (
    <span className={`grid shrink-0 place-items-center rounded-lg bg-white/20 ${className}`} data-symbol={trades ? trade : "cuadrix"} aria-hidden="true">
      {trades ? <TradeIcon trade={trade} className={size} /> : "🌿"}
    </span>
  );
}

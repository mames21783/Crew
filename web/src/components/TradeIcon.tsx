import { TRADE_INFO, type TradeKey } from "@/config/trades";

/** The drawing for one trade. Always shown next to the trade's name, so screen readers skip it. */
export function TradeIcon({ trade, className }: { trade: TradeKey; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"
      className={className} aria-hidden="true">
      {TRADE_INFO[trade].icon.map((d) => <path key={d} d={d} />)}
    </svg>
  );
}

import type { Dict, Lang } from "@/lib/dictionary";
import type { Estimate } from "@/lib/data";
import { changeLines } from "@/lib/change-orders";
import { formatMoney } from "@/lib/money";

/** Under an estimate in the list: its change orders, what they add, and whose signature is missing. */
export function ChangeLines({ estimate, t, lang }: { estimate: Estimate; t: Dict; lang: Lang }) {
  const state = { sent: `⏳ ${t.changeWaiting}`, signed: `✍️ ${t.changeNeedsYou}`, complete: `✅ ${t.changeDone}` };
  return changeLines(estimate).map((c) => (
    <span key={c.state} data-testid="estimate-change" className={`mt-1 block text-[13px] ${c.state === "signed" ? "font-semibold text-amber-800" : "text-muted"}`}>
      {c.count > 1 ? t.changeCount.replace("{n}", String(c.count)) : t.changeOne} {c.cents < 0 ? "−" : "+"}{formatMoney(Math.abs(c.cents), lang)} · {state[c.state]}
    </span>
  ));
}

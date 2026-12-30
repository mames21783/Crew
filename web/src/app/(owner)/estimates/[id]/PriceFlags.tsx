"use client";

import { useState, useTransition } from "react";
import type { Dict } from "@/lib/dictionary";
import type { PriceFlag } from "@/lib/price-check";
import { formatMoney } from "@/lib/money";
import { changeLinePrice } from "../actions";

/** A line changed here: its name, the price it had first, and its price now. */
type Changed = { position: number; line: string; before: number; now: number };

/**
 * The price check's warnings. Each low price has a button that sets that line to the
 * suggested price; the page then shows the new total. The line stays in its place with
 * an Undo until the owner leaves the page.
 * `sendAgain`: what to say after a change when the customer already has the estimate.
 */
export function PriceFlags({ estimateId, flags, sendAgain, lang, t }: { estimateId: string; flags: PriceFlag[]; sendAgain: string; lang: "es" | "en"; t: Dict }) {
  const [changed, setChanged] = useState<Changed[]>([]);
  const [failed, setFailed] = useState(false);
  const [busy, start] = useTransition();
  const money = (cents: number) => formatMoney(cents, lang);

  const change = (position: number, line: string, from: number, to: number) =>
    start(async () => {
      const { ok } = await changeLinePrice(estimateId, position, from, to).catch(() => ({ ok: false }));
      setFailed(!ok);
      if (!ok) return;
      setChanged((list) => {
        const before = list.find((c) => c.position === position)?.before ?? from;
        const rest = list.filter((c) => c.position !== position);
        return to === before ? rest : [...rest, { position, line, before, now: to }];
      });
    });

  const flagged = new Set(flags.map((f) => ("position" in f ? f.position : undefined)));
  const rows = [
    ...changed.filter((c) => !flagged.has(c.position)).map((c) => ({ at: c.position, changed: c, flag: null })),
    ...flags.map((f) => ({ at: ("position" in f ? f.position : undefined) ?? Infinity, changed: null, flag: f })),
  ].sort((a, b) => (a.at === b.at ? 0 : a.at - b.at));

  const button = "inline-flex min-h-11 items-center rounded-xl border px-4 text-sm font-bold disabled:opacity-50";
  return (
    <>
      {flags.length === 0 && <p className="mt-1 text-sm text-muted" data-testid="price-check-ok">✓ {t.priceCheckOk}</p>}
      {rows.length > 0 && (
        <ul className="mt-2 space-y-3 text-sm text-amber-900">
          {rows.map(({ changed: c, flag: f }, i) => c ? (
            <li key={`c${c.position}`} className="flex items-center justify-between gap-3 text-brand-dark">
              <span role="status">✓ {t.priceCheckChanged.replace("{line}", c.line).replace("{price}", money(c.now))}</span>
              <button type="button" disabled={busy} data-testid="price-undo" onClick={() => change(c.position, c.line, c.now, c.before)}
                className={`${button} shrink-0 border-line bg-white text-ink active:bg-gray-50`}>{t.voiceUndo}</button>
            </li>
          ) : f && (
            <li key={`f${i}`}>
              <p>⚠️ {
                f.kind === "below_typical" ? (f.local ? t.priceCheckTypicalLocal : t.priceCheckTypical).replace("{line}", f.line).replace("{yours}", money(f.yours)).replace("{typical}", money(f.typical)).replace("{pct}", String(f.pct))
                  : f.kind === "below_usual" ? t.priceCheckUsual.replace("{line}", f.line).replace("{yours}", money(f.yours)).replace("{usual}", money(f.usual)).replace("{pct}", String(f.pct))
                    : f.kind === "zero" ? t.priceCheckZero.replace("{line}", f.line)
                      : t.priceCheckWins.replace("{won}", String(f.won)).replace("{decided}", String(f.decided))
              }</p>
              {(f.kind === "below_typical" || f.kind === "below_usual") && f.position !== undefined && (
                <button type="button" disabled={busy} data-testid="price-change"
                  onClick={() => change(f.position!, f.line, f.yours, f.kind === "below_typical" ? f.typical : f.usual)}
                  className={`${button} mt-1.5 border-brand bg-white text-brand active:bg-brand-light`}>
                  {t.priceCheckChange.replace("{price}", money(f.kind === "below_typical" ? f.typical : f.usual))}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {failed && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{t.priceCheckChangeFailed}</p>}
      {changed.length > 0 && sendAgain && <p role="status" className="mt-3 rounded-xl bg-brand-light p-3 text-sm font-semibold text-brand-dark">{sendAgain}</p>}
    </>
  );
}

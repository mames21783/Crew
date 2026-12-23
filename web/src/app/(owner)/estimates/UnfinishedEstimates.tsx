"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Dict, Lang } from "@/lib/dictionary";
import { draftHref, draftStore, dropDraft, listDrafts, type EstimateDraft } from "@/lib/estimate-drafts";
import { formatMoney } from "@/lib/money";

/** Estimates the owner started on this phone and hasn't saved, each one tap from going on. */
export function UnfinishedEstimates({ t, lang, businessId, max = 20, className = "" }: {
  t: Dict;
  lang: Lang;
  businessId: string;
  max?: number;
  className?: string;
}) {
  const [drafts, setDrafts] = useState<EstimateDraft[]>([]);
  const [asking, setAsking] = useState<string | null>(null);
  useEffect(() => {
    const load = () => setDrafts(listDrafts(draftStore(), businessId));
    load();
    // Also when the app comes back from the background or another tab changed one.
    window.addEventListener("pageshow", load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener("pageshow", load);
      window.removeEventListener("storage", load);
    };
  }, [businessId]);
  if (drafts.length === 0) return null;
  const drop = (id: string) => {
    dropDraft(draftStore(), businessId, id);
    setAsking(null);
    setDrafts(listDrafts(draftStore(), businessId));
  };
  return (
    <section data-testid="unfinished-estimates" aria-label={t.unfinishedTitle} className={`space-y-2.5 ${className}`}>
      {drafts.slice(0, max).map((d) => (
        <div key={d.id} className="rounded-2xl border-2 border-dashed border-amber-400 bg-amber-50 px-3.5 py-3 text-amber-900">
          <p className="text-[13px] font-semibold">✏️ {d.editing ? `${t.unfinishedEdit} ${t.estimateNo}${d.number ?? ""}` : t.unfinishedTitle}</p>
          <p className="truncate text-[15px] font-bold">{[d.customerName, d.form.title.trim()].filter(Boolean).join(" · ") || t.newEstimate}</p>
          {d.totalCents > 0 && <p className="text-sm tabular-nums">{formatMoney(d.totalCents, lang)}</p>}
          {asking === d.id ? (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setAsking(null)} className="rounded-xl border border-amber-300 bg-white px-3 py-2.5 text-sm font-bold">{t.unfinishedKeep}</button>
              <button type="button" onClick={() => drop(d.id)} className="rounded-xl bg-red-600 px-3 py-2.5 text-sm font-bold text-white">{t.leaveDrop}</button>
            </div>
          ) : (
            <div className="mt-2 flex items-center gap-2">
              <Link href={draftHref(d)} className="flex-1 rounded-xl bg-brand px-3 py-2.5 text-center text-sm font-bold text-white active:bg-brand-dark">{t.unfinishedGo}</Link>
              <button type="button" onClick={() => setAsking(d.id)} aria-label={t.leaveDrop} className="grid h-10 w-10 place-items-center rounded-xl text-lg active:bg-amber-100">🗑️</button>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}

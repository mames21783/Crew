"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import type { Dict } from "@/lib/dictionary";
import { draftStore, dropDraft, listDrafts, newDraftId, pickDraft, readDraft, type EstimateDraft } from "@/lib/estimate-drafts";
import { EstimateForm, type Row } from "./EstimateForm";

type Slot = { id: string; kept: EstimateDraft<Row> | null };

/**
 * The estimate screen with what the owner had not saved yet put back in it. Used for new
 * estimates and for changing saved ones; see lib/estimate-drafts.ts.
 */
export function KeptEstimate({ draftId, fromTranslator = false, ...form }: Omit<ComponentProps<typeof EstimateForm>, "draftId" | "kept"> & {
  /** The unfinished estimate to open; without it, the newest one that fits. */
  draftId?: string;
  /** Just started from the customer translator, so it isn't one the owner left behind. */
  fromTranslator?: boolean;
}) {
  const { t, businessId, estimate, customerId } = form;
  const [slot, setSlot] = useState<Slot | null>(null);
  useEffect(() => {
    const store = draftStore();
    const kept = estimate
      ? readDraft<Row>(store, businessId, estimate.id)
      : (pickDraft(listDrafts(store, businessId), { id: draftId, customerId }) as EstimateDraft<Row> | null);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the phone's storage can only be read after the first paint
    setSlot({ id: estimate?.id ?? kept?.id ?? newDraftId(), kept });
    // Only when the page opens: saving in the background must not restart the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessId, estimate?.id, draftId, customerId]);

  const restart = () => {
    // Changing a saved estimate: back to the saved version. A new one: the old one stays in the list.
    if (estimate) dropDraft(draftStore(), businessId, estimate.id);
    setSlot({ id: estimate?.id ?? newDraftId(), kept: null });
  };

  return (
    <>
      {slot?.kept && (
        <div role="status" data-testid="estimate-restored" className="mx-4 mb-4 rounded-xl bg-brand-light p-3 text-sm text-brand-dark">
          <p className="font-semibold">✓ {estimate ? t.keptEditBack : fromTranslator ? t.convCarried : t.keptBack}</p>
          {!fromTranslator && (
            <button type="button" onClick={restart} className="mt-1 py-1 font-semibold underline">
              {estimate ? t.keptEditUndo : t.keptStartOther}
            </button>
          )}
        </div>
      )}
      {/* The key starts the form again once the phone's copy has been read. */}
      <EstimateForm key={slot ? `${slot.id}:${slot.kept ? "kept" : "new"}` : "first"} {...form} draftId={slot?.id} kept={slot?.kept ?? undefined} />
    </>
  );
}

/**
 * Leaving an estimate with work in it asks first: a tap on the tabs, the back arrow or the menu
 * doesn't close it. Links inside the form (like the phone call screen) are left alone.
 */
export function LeaveEstimate({ t, on, kept, editing, cancelHref, onDrop }: {
  t: Dict;
  /** There is work that isn't saved. */
  on: boolean;
  /** The phone is keeping a copy, so it can be finished later. */
  kept: boolean;
  editing: boolean;
  cancelHref: string;
  onDrop: () => void;
}) {
  const router = useRouter();
  const sheet = useRef<HTMLDialogElement>(null);
  const [target, setTarget] = useState(cancelHref);
  const ask = (href: string) => {
    setTarget(href);
    if (!sheet.current?.open) sheet.current?.showModal();
  };
  useEffect(() => {
    if (!on) return;
    // On window, before the app's own links hear the tap.
    const tapped = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.closest("form")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      e.preventDefault();
      e.stopPropagation();
      // The Help sheet may be open on top.
      a.closest("dialog")?.close();
      ask(url.pathname + url.search + url.hash);
    };
    window.addEventListener("click", tapped, true);
    return () => window.removeEventListener("click", tapped, true);
  }, [on]);

  const leave = () => {
    sheet.current?.close();
    router.push(target);
  };
  return (
    <>
      <button type="button" className="btn-secondary" onClick={() => (on ? ask(cancelHref) : router.push(cancelHref))}>{t.cancel}</button>
      <dialog ref={sheet} data-testid="leave-estimate" aria-labelledby="leave-estimate-title"
        className="m-0 mt-auto w-full max-w-none rounded-t-3xl bg-page p-0 text-ink backdrop:bg-black/40 sm:mx-auto sm:mb-auto sm:max-w-md sm:rounded-3xl">
        <div className="space-y-2.5 px-4 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          <h2 id="leave-estimate-title" className="text-lg font-extrabold">{editing ? t.leaveEditTitle : t.leaveTitle}</h2>
          {kept && <p className="pb-1 text-sm text-gray-600">{t.leaveHelp}</p>}
          <button type="button" className="btn-primary w-full" onClick={() => sheet.current?.close()}>✏️ {t.leaveStay}</button>
          {kept && <button type="button" className="btn-secondary w-full" onClick={leave}>🕓 {t.leaveLater}</button>}
          <button type="button" className="w-full rounded-xl py-3 font-semibold text-red-600 active:bg-red-50"
            onClick={() => { onDrop(); leave(); }}>
            🗑️ {editing ? t.leaveDropEdit : t.leaveDrop}
          </button>
        </div>
      </dialog>
    </>
  );
}

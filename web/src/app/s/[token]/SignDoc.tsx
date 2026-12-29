"use client";

import { useActionState, useEffect, useState } from "react";
import { initialsOf } from "@/lib/esign/common";
import { SignaturePad } from "@/components/SignaturePad";
import { NameTap } from "@/components/NameTap";
import { ListenButton } from "@/components/ListenButton";
import type { ListenVoice } from "@/lib/listen";
import { sentencesOf } from "@/lib/page-speech";
import { declineDocument, signDocument, type DocSignState } from "./actions";

type Words = Record<"tapToInitial" | "initialed" | "needInitials" | "yourName" | "yourInitials" | "drawSignature" | "drawHint" | "clear"
  | "consentCheck" | "consentNeeded" | "nameNeeded" | "tryAgain" | "signDoc" | "signing" | "declineDoc" | "docThanks" | "docDeclined"
  | "approveChange" | "priceChange" | "newTotal" | "iAm" | "listenTerms" | "listenPart" | "stopListening", string>;

export function SignDoc({ token, kind, parts, wants, priceChange, newTotal, consent, consentVoice, partVoices, inPerson, words, customer, lang }: {
  token: string; kind: "change_order" | "agreement"; parts: string[]; wants: number[];
  priceChange: string | null; newTotal: string | null; consent: string; consentVoice?: ListenVoice; partVoices: (ListenVoice | undefined)[]; inPerson: boolean; words: Words;
  customer: string; lang: "es" | "en";
}) {
  const [state, action, pending] = useActionState<DocSignState, FormData>(signDocument, {});
  const [declined, declineAction, declining] = useActionState<DocSignState, FormData>(declineDocument, {});
  // The half-filled form waits in this tab, so leaving and coming back loses nothing.
  const key = `cuadrix:sign:${token}`;
  const [draft, setDraft] = useState({ name: "", initials: "", touched: false, tapped: {} as Record<number, string>, consent: false, nameTapped: false });
  const [ready, setReady] = useState(false);
  const { name, initials, touched, tapped } = draft;
  // For the signing record: the name was filled with the "I am ..." button, not typed.
  const nameTapped = draft.nameTapped === true && name.trim() === customer.trim();
  const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));
  const setTapped = (f: (t: Record<number, string>) => Record<number, string>) => setDraft((d) => ({ ...d, tapped: f(d.tapped) }));
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage only exists in the browser, after the first paint
      if (saved && typeof saved.name === "string") setDraft({ ...saved, tapped: saved.tapped ?? {} });
    } catch { /* nothing saved */ }
    setReady(true);
  }, [key]);
  useEffect(() => {
    if (!ready) return;
    try { sessionStorage.setItem(key, JSON.stringify(draft)); } catch { /* not kept */ }
  }, [draft, ready, key]);
  const missing = wants.filter((n) => !tapped[n]).length;

  if (state.done || declined.done) {
    return (
      <p role="status" className="card font-semibold text-brand-dark">
        {state.done ? `✅ ${words.docThanks}` : words.docDeclined}
      </p>
    );
  }

  const onName = (v: string) => set(touched ? { name: v } : { name: v, initials: initialsOf(v) });
  const toggle = (n: number) => {
    setTapped((t) => {
      const next = { ...t };
      if (next[n]) delete next[n];
      else next[n] = new Date().toISOString();
      return next;
    });
  };
  const initialBox = (n: number, label: string) => (
    <button key={`i${n}`} type="button" onClick={() => toggle(n)} aria-pressed={Boolean(tapped[n])} data-testid={`initial-${n}`}
      className={`mt-2 flex w-full items-center gap-3 rounded-xl border-2 px-3 py-2 text-left font-sans text-sm font-semibold ${tapped[n] ? "border-brand bg-brand-light text-brand-dark" : "border-dashed border-amber-400 bg-amber-50 text-amber-900"}`}>
      <span className="grid h-9 min-w-12 place-items-center rounded-lg bg-white px-2 font-serif text-lg italic">{tapped[n] ? (initials || "✓") : "✍️"}</span>
      <span className="flex-1">{tapped[n] ? `${words.initialed} ✓` : label}</span>
    </button>
  );

  const error = state.error ?? declined.error;
  return (
    <form action={action} className="space-y-3" onSubmit={() => {
      try { sessionStorage.removeItem(key); sessionStorage.removeItem(`${key}:drawn`); } catch { /* fine */ }
    }}>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="name_tapped" value={nameTapped ? "1" : "0"} />
      <input type="hidden" name="in_person" value={inPerson ? "1" : "0"} />
      <input type="hidden" name="initialed" value={JSON.stringify(Object.entries(tapped).map(([part, at]) => ({ part: Number(part), at })))} />

      <article className="card space-y-3 font-serif text-[15px] leading-relaxed">
        {parts.map((p, i) => (
          <div key={i}>
            <p className="whitespace-pre-wrap">{p}</p>
            {kind === "agreement" && (
              <div className="mt-1.5">
                <ListenButton small sentences={sentencesOf(p)} voice={partVoices[i]} lang={lang} label={words.listenPart} stopLabel={words.stopListening} />
              </div>
            )}
            {kind === "agreement" && wants.includes(i + 1) && initialBox(i + 1, words.tapToInitial)}
          </div>
        ))}
        {kind === "change_order" && priceChange && (
          <div className="rounded-xl bg-page p-3 font-sans">
            <p className="flex justify-between text-base font-bold"><span>{words.priceChange}</span><span className="tabular-nums">{priceChange}</span></p>
            {newTotal && <p className="flex justify-between"><span>{words.newTotal}</span><span className="tabular-nums">{newTotal}</span></p>}
            {wants.includes(0) && initialBox(0, words.approveChange)}
          </div>
        )}
      </article>

      <section className="card space-y-3">
        <NameTap name={customer} label={words.iAm} value={name} onPick={(v) => {
          onName(v);
          set({ nameTapped: true });
        }} />
        <div className="grid grid-cols-[1fr_5.5rem] gap-2">
          <div>
            <label htmlFor="sign_name" className="field-label">{words.yourName}</label>
            <input id="sign_name" name="sign_name" className="field-input" required maxLength={120} autoComplete="name"
              value={name} onChange={(e) => {
                onName(e.target.value);
                set({ nameTapped: false });
              }} />
          </div>
          <div>
            <label htmlFor="initials" className="field-label">{words.yourInitials}</label>
            <input id="initials" name="initials" className="field-input text-center uppercase" maxLength={6}
              value={initials} onChange={(e) => set({ touched: true, initials: e.target.value.toUpperCase() })} />
          </div>
        </div>
        {name.trim() && <p className="rounded-xl bg-white px-3 py-1 font-serif text-2xl italic" aria-hidden="true">{name}</p>}
        <SignaturePad name="signature" label={words.drawSignature} clearLabel={words.clear} hint={words.drawHint} storageKey={`${key}:drawn`} />
        <p className="text-xs leading-relaxed text-muted">{consent}</p>
        <ListenButton small sentences={sentencesOf(consent)} voice={consentVoice} lang={lang} label={words.listenTerms} stopLabel={words.stopListening} />
        <label className="flex items-start gap-3 text-[15px] font-medium">
          <input type="checkbox" name="consent" required className="mt-1 h-5 w-5 accent-[var(--color-brand)]"
            checked={draft.consent} onChange={(e) => set({ consent: e.target.checked })} />
          <span>{words.consentCheck}</span>
        </label>
        {missing > 0 && <p className="text-sm font-medium text-amber-800">{words.needInitials.replace("{n}", String(missing))}</p>}
        {error && (
          <p role="alert" className="text-sm font-medium text-red-600">
            {error === "needInitials" ? words.needInitials.replace("{n}", String(state.missing ?? 1)) : words[error]}
          </p>
        )}
        <button className="btn-primary" disabled={pending || missing > 0}>{pending ? words.signing : `✍️ ${words.signDoc}`}</button>
        <button formAction={declineAction} formNoValidate disabled={pending || declining}
          className="w-full rounded-xl py-3 font-semibold text-gray-600 active:bg-gray-100">
          {words.declineDoc}
        </button>
      </section>
    </form>
  );
}

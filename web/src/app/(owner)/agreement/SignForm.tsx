"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { fill } from "@/lib/dictionary";
import { initialsOf } from "@/lib/esign/common";
import { SignaturePad } from "@/components/SignaturePad";
import { signPilotAgreement, type SignState } from "./actions";

type Clause = { n: number; heading: string; body: string; initial?: boolean };
type Words = Record<
  | "agreementInitialHere" | "agreementInitialed" | "agreementYourName" | "agreementInitials" | "agreementSignTitle"
  | "agreementConsentCheck" | "agreementPrivacyCheck" | "agreementDraw" | "agreementDrawHint" | "agreementClear"
  | "agreementSign" | "agreementSigning" | "agreementNeedInitials" | "agreementNeedConsent" | "agreementNeedName"
  | "agreementError" | "agreementNotReady" | "agreementOwnerOnly" | "agreementReadPrivacy" | "agreementBackToSign",
  string
>;

/** Where the half-filled form waits (this tab only) if the owner leaves the page and comes back. */
const DRAFT = "cuadrix:pilot-agreement-draft";
const DRAWN = "cuadrix:pilot-agreement-signature";
type Draft = { name: string; initials: string; touched: boolean; tapped: Record<number, string>; consent: boolean; privacy: boolean };

const NAME = "{{name}}";

export function SignForm({ docLang, fromSettings, title, parties, clauses, closing, consent, defaultName, privacyNote, words }: {
  docLang: "es" | "en";
  /** Opened from Settings: after signing, the owner stays with the agreement instead of going to their first steps. */
  fromSettings: boolean;
  title: string; parties: string; clauses: Clause[]; closing: string; consent: string;
  defaultName: string; privacyNote: ReactNode; words: Words;
}) {
  const [state, action, pending] = useActionState<SignState, FormData>(signPilotAgreement, {});
  const [draft, setDraft] = useState<Draft>({
    name: defaultName, initials: initialsOf(defaultName), touched: false, tapped: {}, consent: false, privacy: false,
  });
  const [ready, setReady] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);
  const { name, initials, touched: initialsTouched, tapped } = draft;
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const setTapped = (f: (t: Record<number, string>) => Record<number, string>) => setDraft((d) => ({ ...d, tapped: f(d.tapped) }));

  // Bring back what they already filled in (if they left to read something and came back).
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(DRAFT) ?? "null") as Draft | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage only exists in the browser, after the first paint
      if (saved && typeof saved.name === "string") setDraft({ ...saved, tapped: saved.tapped ?? {} });
    } catch { /* nothing saved */ }
    setReady(true);
  }, []);
  // Saves only after the saved draft is back, so the empty form never overwrites it.
  useEffect(() => {
    if (!ready) return;
    try { sessionStorage.setItem(DRAFT, JSON.stringify(draft)); } catch { /* not kept */ }
  }, [draft, ready]);
  const needed = clauses.filter((c) => c.initial).map((c) => c.n);
  const missing = needed.filter((n) => !tapped[n]).length;
  const shownName = name.trim() || "______";

  const onName = (v: string) => set(initialsTouched ? { name: v } : { name: v, initials: initialsOf(v) });
  const toggle = (n: number) => {
    if (!initials.trim()) return;
    setTapped((t) => {
      const next = { ...t };
      if (next[n]) delete next[n];
      else next[n] = new Date().toISOString();
      return next;
    });
  };

  return (
    <form action={action} className="space-y-4" onSubmit={() => {
      // Signed (or trying): the draft isn't needed once the server has it. Kept in memory if it fails.
      try { sessionStorage.removeItem(DRAFT); sessionStorage.removeItem(DRAWN); } catch { /* fine */ }
    }}>
      <input type="hidden" name="doc_lang" value={docLang} />
      {fromSettings && <input type="hidden" name="from" value="settings" />}
      <input type="hidden" name="initialed" value={JSON.stringify(Object.entries(tapped).map(([clause, at]) => ({ clause: Number(clause), at })))} />

      <article className="card space-y-3 text-[15px] leading-relaxed">
        <h2 className="text-lg font-bold">{title}</h2>
        <p>{parties.split(NAME).flatMap((part, i) => (i ? [<strong key={i}>{shownName}</strong>, part] : [part]))}</p>
        <ol className="space-y-3">
          {clauses.map((c) => (
            <li key={c.n}>
              <p><strong>{c.n}. {c.heading}</strong> {c.body}</p>
              {c.initial && (
                <button type="button" onClick={() => toggle(c.n)} aria-pressed={Boolean(tapped[c.n])}
                  data-testid={`initial-${c.n}`}
                  className={`mt-2 flex w-full items-center gap-3 rounded-xl border-2 px-3 py-2 text-left text-sm font-semibold ${tapped[c.n] ? "border-brand bg-brand-light text-brand-dark" : "border-dashed border-amber-400 bg-amber-50 text-amber-900"}`}>
                  <span className="grid h-9 min-w-12 place-items-center rounded-lg bg-white px-2 font-serif text-lg italic">
                    {tapped[c.n] ? initials : "✍️"}
                  </span>
                  <span className="flex-1">{tapped[c.n] ? `${words.agreementInitialed} ✓` : words.agreementInitialHere}</span>
                </button>
              )}
            </li>
          ))}
        </ol>
        <p className="text-sm text-muted">{closing}</p>
      </article>

      <section className="card space-y-3">
        <h2 className="text-lg font-bold">{words.agreementSignTitle}</h2>
        <div className="grid grid-cols-[1fr_6rem] gap-2">
          <div>
            <label htmlFor="sign_name" className="field-label">{words.agreementYourName}</label>
            <input id="sign_name" name="sign_name" className="field-input" required maxLength={120} autoComplete="name"
              value={name} onChange={(e) => onName(e.target.value)} />
          </div>
          <div>
            <label htmlFor="initials" className="field-label">{words.agreementInitials}</label>
            <input id="initials" name="initials" className="field-input text-center uppercase" required maxLength={6}
              value={initials} onChange={(e) => set({ touched: true, initials: e.target.value.toUpperCase() })} />
          </div>
        </div>
        <p className="rounded-xl bg-white px-3 py-2 font-serif text-2xl italic text-ink" aria-hidden="true">{name.trim() || " "}</p>
        <SignaturePad name="signature" label={words.agreementDraw} clearLabel={words.agreementClear} hint={words.agreementDrawHint} storageKey={DRAWN} />
        <p className="text-xs leading-relaxed text-muted">{consent}</p>
        <label className="flex items-start gap-3 text-[15px] font-medium">
          <input type="checkbox" name="consent" required className="mt-1 h-5 w-5 accent-[var(--color-brand)]"
            checked={draft.consent} onChange={(e) => set({ consent: e.target.checked })} />
          <span>{words.agreementConsentCheck}</span>
        </label>
        <label className="flex items-start gap-3 text-[15px] font-medium">
          <input type="checkbox" name="privacy" required className="mt-1 h-5 w-5 accent-[var(--color-brand)]"
            checked={draft.privacy} onChange={(e) => set({ privacy: e.target.checked })} />
          <span>{words.agreementPrivacyCheck}</span>
        </label>
        {/* The privacy note opens on top of the agreement, so nothing typed here is lost. */}
        <button type="button" onClick={() => sheet.current?.showModal()} className="text-sm font-semibold text-brand underline">
          🔒 {words.agreementReadPrivacy}
        </button>
        <dialog ref={sheet} aria-label={words.agreementReadPrivacy}
          className="m-0 mt-auto h-[88dvh] max-h-none w-full max-w-none rounded-t-3xl bg-page p-0 backdrop:bg-black/40 sm:mx-auto sm:max-w-md">
          <div className="sticky top-0 z-10 flex justify-end bg-page/95 px-4 pt-3 pb-2">
            <button type="button" onClick={() => sheet.current?.close()} className="rounded-full bg-brand px-4 py-2 text-sm font-bold text-white">
              ✓ {words.agreementBackToSign}
            </button>
          </div>
          <div className="pb-8">{privacyNote}</div>
        </dialog>
        {missing > 0 && <p className="text-sm font-medium text-amber-800">{fill(words.agreementNeedInitials, missing)}</p>}
        {state.error && (
          <p role="alert" className="text-sm font-medium text-red-600">
            {state.error === "agreementNeedInitials" ? fill(words.agreementNeedInitials, state.missing ?? 1) : words[state.error]}
          </p>
        )}
        <button className="btn-primary" disabled={pending || missing > 0}>
          {pending ? words.agreementSigning : `✍️ ${words.agreementSign}`}
        </button>
      </section>
    </form>
  );
}

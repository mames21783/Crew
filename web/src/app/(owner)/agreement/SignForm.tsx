"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { fill } from "@/lib/dictionary";
import { initialsOf } from "@/lib/esign/common";
import { SignaturePad } from "@/components/SignaturePad";
import { signPilotAgreement, type SignState } from "./actions";

type Clause = { n: number; heading: string; body: string; initial?: boolean };
type Words = Record<
  | "agreementInitialHere" | "agreementInitialed" | "agreementYourName" | "agreementInitials" | "agreementSignTitle"
  | "agreementConsentCheck" | "agreementPrivacyCheck" | "agreementDraw" | "agreementDrawHint" | "agreementClear"
  | "agreementSign" | "agreementSigning" | "agreementNeedInitials" | "agreementNeedConsent" | "agreementNeedName"
  | "agreementError" | "agreementNotReady" | "agreementOwnerOnly",
  string
>;

const NAME = "{{name}}";

export function SignForm({ docLang, title, parties, clauses, closing, consent, defaultName, words }: {
  docLang: "es" | "en"; title: string; parties: string; clauses: Clause[]; closing: string; consent: string;
  defaultName: string; words: Words;
}) {
  const [state, action, pending] = useActionState<SignState, FormData>(signPilotAgreement, {});
  const [name, setName] = useState(defaultName);
  const [initials, setInitials] = useState(initialsOf(defaultName));
  const [initialsTouched, setInitialsTouched] = useState(false);
  const [tapped, setTapped] = useState<Record<number, string>>({});
  const needed = clauses.filter((c) => c.initial).map((c) => c.n);
  const missing = needed.filter((n) => !tapped[n]).length;
  const shownName = name.trim() || "______";

  const onName = (v: string) => {
    setName(v);
    if (!initialsTouched) setInitials(initialsOf(v));
  };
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
    <form action={action} className="space-y-4">
      <input type="hidden" name="doc_lang" value={docLang} />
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
              value={initials} onChange={(e) => { setInitialsTouched(true); setInitials(e.target.value.toUpperCase()); }} />
          </div>
        </div>
        <p className="rounded-xl bg-white px-3 py-2 font-serif text-2xl italic text-ink" aria-hidden="true">{name.trim() || " "}</p>
        <SignaturePad name="signature" label={words.agreementDraw} clearLabel={words.agreementClear} hint={words.agreementDrawHint} />
        <p className="text-xs leading-relaxed text-muted">{consent}</p>
        <label className="flex items-start gap-3 text-[15px] font-medium">
          <input type="checkbox" name="consent" required className="mt-1 h-5 w-5 accent-[var(--color-brand)]" />
          <span>{words.agreementConsentCheck}</span>
        </label>
        <label className="flex items-start gap-3 text-[15px] font-medium">
          <input type="checkbox" name="privacy" required className="mt-1 h-5 w-5 accent-[var(--color-brand)]" />
          <span>
            {words.agreementPrivacyCheck} (<Link href="/privacy" target="_blank" className="text-brand underline">/privacy</Link>)
          </span>
        </label>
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

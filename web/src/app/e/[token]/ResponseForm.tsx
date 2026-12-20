"use client";

import { useActionState } from "react";
import { respondToEstimate, type RespondState } from "./actions";
import { SignaturePad } from "@/components/SignaturePad";

type Words = Record<
  "acceptTitle" | "yourName" | "accept" | "decline" | "thanksAccepted" | "thanksDeclined" | "nameNeeded" | "tryAgain"
  | "consentNeeded" | "consentCheck" | "drawSignature" | "drawHint" | "clear",
  string
>;

export function ResponseForm({ token, words, disabled, consent }: { token: string; words: Words; disabled: boolean; consent: string }) {
  const [state, action, pending] = useActionState<RespondState, FormData>(respondToEstimate, {});
  if (state.done) {
    return (
      <p role="status" className="rounded-xl bg-brand-light px-4 py-3 font-semibold text-brand-dark">
        {state.done === "accepted" ? words.thanksAccepted : words.thanksDeclined}
      </p>
    );
  }
  return (
    <form action={action} className="space-y-3 print:hidden">
      <h2 className="text-lg font-bold">{words.acceptTitle}</h2>
      <input type="hidden" name="token" value={token} />
      <div>
        <label htmlFor="name" className="field-label">{words.yourName}</label>
        <input id="name" name="name" className="field-input" required maxLength={120}
          autoComplete="name" disabled={disabled} />
      </div>
      <SignaturePad name="signature" label={words.drawSignature} clearLabel={words.clear} hint={words.drawHint} storageKey={`cuadrix:estimate:${token}:drawn`} />
      <p className="text-xs leading-relaxed text-muted">{consent}</p>
      <label className="flex items-start gap-3 text-[15px] font-medium">
        <input type="checkbox" name="consent" required disabled={disabled} className="mt-1 h-5 w-5 accent-[var(--color-brand)]" />
        <span>{words.consentCheck}</span>
      </label>
      {state.error && (
        <p role="alert" className="text-sm font-medium text-red-600">{words[state.error]}</p>
      )}
      <button name="choice" value="accept" className="btn-primary" disabled={disabled || pending}>
        ✍️ {words.accept}
      </button>
      <button name="choice" value="decline" formNoValidate
        className="w-full rounded-xl py-3 font-semibold text-gray-600 active:bg-gray-100 disabled:opacity-60"
        disabled={disabled || pending}>
        {words.decline}
      </button>
    </form>
  );
}

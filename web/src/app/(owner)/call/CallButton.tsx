"use client";

import { useActionState } from "react";
import type { Dict } from "@/lib/dictionary";
import { PhoneIcon } from "@/components/Icons";
import { startTranslatedCall, type CallState } from "./actions";

/**
 * Starts a translated call: the owner's own phone rings. Who speaks what is shown
 * first, because a phone left in the other language would swap the two sides.
 */
export function CallButton({ customer, youSpeak, t }: { customer: { id: string; name: string }; youSpeak: "es" | "en"; t: Dict }) {
  const [state, action, pending] = useActionState<CallState, FormData>(startTranslatedCall, { problem: null, ringing: false });
  const problem = state.problem && {
    demo: t.call1Demo, nophone: t.call1NoPhone, ownphone: t.call1OwnPhone, busy: t.call1Busy, config: t.call1Failed, other: t.call1Failed,
  }[state.problem];
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="$customer" value={customer.id} />
      <fieldset className="space-y-2" data-testid="call-languages">
        <legend className="sr-only">{t.call1Who}</legend>
        {(youSpeak === "en" ? ["en", "es"] as const : ["es", "en"] as const).map((l) => (
          <label key={l} className="flex cursor-pointer items-center gap-3 rounded-xl border border-gray-200 p-3 text-sm has-checked:border-brand has-checked:font-semibold">
            <input type="radio" name="$you" value={l} defaultChecked={l === youSpeak} className="h-5 w-5 shrink-0 accent-brand" />
            {(l === "en" ? t.call1YouEnglish : t.call1YouSpanish).replace("{name}", () => customer.name)}
          </label>
        ))}
      </fieldset>
      <button type="submit" disabled={pending} className="btn-primary flex w-full items-center justify-center gap-2">
        <PhoneIcon className="h-5 w-5" /> {pending ? t.call1Starting : t.call1Button}
      </button>
      {!pending && state.ringing && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-800">{t.call1Ringing}</p>}
      {!pending && problem && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{problem}</p>}
    </form>
  );
}

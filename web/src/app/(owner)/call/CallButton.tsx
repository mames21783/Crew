"use client";

import { useActionState } from "react";
import type { Dict } from "@/lib/dictionary";
import { PhoneIcon } from "@/components/Icons";
import { startTranslatedCall, type CallState } from "./actions";

/** Starts a translated call: the owner's own phone rings. */
export function CallButton({ customerId, t }: { customerId: string; t: Dict }) {
  const [state, action, pending] = useActionState<CallState, FormData>(startTranslatedCall, { problem: null, ringing: false });
  const problem = state.problem && {
    demo: t.call1Demo, nophone: t.call1NoPhone, ownphone: t.call1OwnPhone, busy: t.call1Busy, config: t.call1Failed, other: t.call1Failed,
  }[state.problem];
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="$customer" value={customerId} />
      <button type="submit" disabled={pending} className="btn-primary flex w-full items-center justify-center gap-2">
        <PhoneIcon className="h-5 w-5" /> {pending ? t.call1Starting : t.call1Button}
      </button>
      {!pending && state.ringing && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-800">{t.call1Ringing}</p>}
      {!pending && problem && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{problem}</p>}
    </form>
  );
}

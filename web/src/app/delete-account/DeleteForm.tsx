"use client";

import { useActionState } from "react";
import { requestDeletion, type DeleteState } from "./actions";

type Words = { type: string; why: string; button: string; wrong: string; tryAgain: string };

export function DeleteForm({ words }: { words: Words }) {
  const [state, action, pending] = useActionState<DeleteState, FormData>(requestDeletion, {});
  return (
    <form action={action} className="card space-y-3" data-testid="delete-account-form">
      <label className="block">
        <span className="field-label">{words.why}</span>
        <textarea name="reason" rows={2} maxLength={1000} className="field-input mt-1" />
      </label>
      <label className="block">
        <span className="field-label">{words.type}</span>
        <input name="confirm" autoComplete="off" autoCapitalize="characters" className="field-input mt-1" data-testid="delete-confirm" />
      </label>
      {state.error && <p role="alert" className="text-sm font-medium text-red-600">{state.error === "wrong" ? words.wrong : words.tryAgain}</p>}
      <button disabled={pending} className="w-full rounded-xl bg-red-600 px-4 py-3 font-bold text-white active:bg-red-700 disabled:opacity-60" data-testid="delete-submit">
        {words.button}
      </button>
    </form>
  );
}

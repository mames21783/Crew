"use client";

import { useState, useTransition } from "react";
import { readDocument } from "../actions";

/** The document's words in the app's language, above the original the customer signs. */
export function ReadInMyLanguage({ id, showTitle, words }: {
  id: string;
  /** Only when the owner typed the title: change orders are already titled in the app's language. */
  showTitle: boolean;
  words: { read: string; reading: string; note: string; failed: string };
}) {
  const [copy, setCopy] = useState<{ title: string; body: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  if (copy) {
    return (
      <div className="space-y-2 rounded-xl bg-brand-light p-3" data-testid="doc-reading">
        <p className="text-sm font-semibold text-brand-dark">🌎 {words.note}</p>
        {showTitle && <p className="font-bold">{copy.title}</p>}
        <p className="whitespace-pre-wrap">{copy.body}</p>
      </div>
    );
  }
  return (
    <div>
      <button type="button" className="btn-secondary" disabled={pending} data-testid="doc-read"
        onClick={() => start(async () => {
          setFailed(false);
          const res = await readDocument(id).catch(() => null);
          setCopy(res);
          setFailed(!res);
        })}>
        🌎 {pending ? words.reading : words.read}
      </button>
      {failed && <p role="alert" className="mt-1 text-sm font-medium text-red-600">{words.failed}</p>}
    </div>
  );
}

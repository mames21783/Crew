"use client";

import { useActionState, useState } from "react";
import { formatMoney, parseMoney } from "@/lib/money";
import { createDocument, type DocFormState } from "../actions";

type Words = Record<"docWhat" | "docWhatPh" | "docAmount" | "docAmountHelp" | "docJobTotal" | "docTitle" | "docTitleAgreementPh"
  | "docBody" | "docBodyHelp" | "docInitialEach" | "docInitialChange" | "docCreate" | "docError" | "docNotReady" | "docBrackets" | "saving", string>;

export function DocForm({ kind, customer, estimate, jobTotal, title, body, lang, words }: {
  kind: "change_order" | "agreement"; customer: string; estimate?: string; jobTotal?: number;
  title?: string; body?: string; lang: "es" | "en"; words: Words;
}) {
  const [state, action, pending] = useActionState<DocFormState, FormData>(createDocument, {});
  const [amount, setAmount] = useState("");
  const raw = amount.trim();
  const cents = parseMoney(raw.replace(/^[-−–+]\s*/, "") || "0");
  const change = cents === null ? null : /^[-−–]/.test(raw) ? -cents : cents;

  return (
    <form action={action} className="card mx-4 space-y-3">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="customer" value={customer} />
      {estimate && <input type="hidden" name="estimate" value={estimate} />}
      {kind === "agreement" && (
        <div>
          <label htmlFor="title" className="field-label">{words.docTitle}</label>
          <input id="title" name="title" className="field-input" required maxLength={160} defaultValue={title} placeholder={words.docTitleAgreementPh} />
        </div>
      )}
      <div>
        <label htmlFor="body" className="field-label">{kind === "change_order" ? words.docWhat : words.docBody}</label>
        <textarea id="body" name="body" required maxLength={30000} rows={kind === "change_order" ? 4 : 16}
          className="field-input font-normal leading-relaxed" defaultValue={body}
          placeholder={kind === "change_order" ? words.docWhatPh : undefined} />
        {kind === "agreement" && <p className="mt-1 text-xs text-muted">{words.docBodyHelp}</p>}
      </div>
      {kind === "change_order" && (
        <div>
          <label htmlFor="amount" className="field-label">{words.docAmount}</label>
          <input id="amount" name="amount" inputMode="text" className="field-input" placeholder="0.00"
            value={amount} onChange={(e) => setAmount(e.target.value)} />
          <p className="mt-1 text-xs text-muted">{words.docAmountHelp}</p>
          {jobTotal !== undefined && change !== null && (
            <p className="mt-2 font-semibold">{words.docJobTotal.replace("{n}", formatMoney(Math.max(jobTotal + change, 0), lang))}</p>
          )}
        </div>
      )}
      <label className="flex items-center gap-3 text-[15px] font-medium">
        <input type="checkbox" name="initial_each" defaultChecked className="h-5 w-5 accent-[var(--color-brand)]" />
        {kind === "change_order" ? words.docInitialChange : words.docInitialEach}
      </label>
      {state.error && <p role="alert" className="text-sm font-medium text-red-600">{words[state.error]}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? words.saving : `✍️ ${words.docCreate}`}</button>
    </form>
  );
}

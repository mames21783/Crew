"use client";

import { useState, useTransition } from "react";
import { postReply, previewReply, type ReplyProblem } from "./actions";
import type { ReviewWords } from "@/lib/reviews-words";

type Props = {
  reviewName: string;
  /** The reviewer's language ("en", "es"…). */
  reviewLang: string;
  /** The owner's language: when it matches the reviewer's, there's nothing to translate. */
  ownerLang: "es" | "en";
  hasReply: boolean;
  w: ReviewWords;
  errors: Record<ReplyProblem, string>;
};

export function ReplyBox({ reviewName, reviewLang, ownerLang, hasReply, w, errors }: Props) {
  const [open, setOpen] = useState(!hasReply);
  const [written, setWritten] = useState("");
  const [preview, setPreview] = useState<{ text: string; lang: string } | null>(null);
  const [error, setError] = useState<ReplyProblem | null>(null);
  const [done, setDone] = useState<"posted" | "demo" | null>(null);
  const [busy, start] = useTransition();
  const sameLang = reviewLang.slice(0, 2) === ownerLang;
  const langName = (code: string) => w.langNames[code] ?? code.toUpperCase();

  if (done) {
    return <p role="status" data-testid="review-posted" className="mt-3 rounded-xl bg-brand-light px-3 py-2 text-sm font-medium text-brand-dark">{done === "demo" ? w.demoPosted : w.posted}</p>;
  }
  if (!open) {
    return <button type="button" onClick={() => setOpen(true)} className="mt-2 text-sm font-semibold text-brand">{w.change}</button>;
  }

  const showPreview = () => start(async () => {
    setError(null);
    if (!written.trim()) return setError("empty");
    if (sameLang) return setPreview({ text: written.trim(), lang: reviewLang.slice(0, 2) });
    const r = await previewReply(written, reviewLang);
    if (r.ok) setPreview({ text: r.text, lang: r.lang });
    else setError(r.problem);
  });

  const publish = (text: string, lang: string) => start(async () => {
    setError(null);
    const r = await postReply(reviewName, written, text, lang);
    if (r.ok) setDone(r.demo ? "demo" : "posted");
    else setError(r.problem);
  });

  return (
    <div className="mt-3 space-y-2" data-testid="reply-box">
      {!preview ? (
        <>
          <label className="block">
            <span className="field-label">{w.replyLabel}</span>
            <textarea value={written} onChange={(e) => setWritten(e.target.value)} rows={3} maxLength={3000}
              placeholder={w.replyPlaceholder} data-testid="reply-text" className="field" />
          </label>
          <button type="button" onClick={showPreview} disabled={busy} data-testid="reply-preview" className="btn-secondary w-full">
            {busy ? w.previewing : w.preview}
          </button>
        </>
      ) : (
        <>
          <p className="text-xs font-semibold text-muted">{w.willPost} <span className="font-normal">({w.inLanguage.replace("{lang}", langName(preview.lang))})</span></p>
          <p data-testid="reply-translated" className="rounded-xl border border-line bg-white px-3 py-2 text-sm whitespace-pre-wrap">{preview.text}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPreview(null)} disabled={busy} className="btn-secondary flex-1">{w.editReply}</button>
            <button type="button" onClick={() => publish(preview.text, preview.lang)} disabled={busy} data-testid="reply-post" className="btn-primary flex-1">
              {busy ? w.posting : w.post}
            </button>
          </div>
        </>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{errors[error]}</p>}
      {error === "translate" && !preview && written.trim() && (
        <button type="button" onClick={() => publish(written, reviewLang)} disabled={busy} className="text-sm font-semibold text-brand">{w.postAsIs}</button>
      )}
    </div>
  );
}

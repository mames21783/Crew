"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { Dict, Lang } from "@/lib/dictionary";
import type { DraftResult } from "@/lib/packs/draft";
import { NOTHING_SAID, type Said } from "@/lib/estimate-drafts";
import { useDictation } from "@/components/useDictation";
import { draftEstimate } from "./ai-actions";

export function AiDraft({
  t,
  lang,
  serverVoice,
  customerLang,
  hasCustomer,
  onResult,
  seed,
  start = NOTHING_SAID,
  onChange,
  onBusy,
}: {
  t: Dict;
  lang: Lang;
  /** True when the app can send recordings to the speech-to-text service. */
  serverVoice: boolean;
  customerLang: "en" | "es";
  hasCustomer: boolean;
  onResult: (r: DraftResult) => void;
  /** Text handed over from the conversation translator; replaces what's in the box. */
  seed?: { text: string; n: number };
  /** What was in the box, assumed and asked when the owner left without saving. */
  start?: Said;
  /** Every change to those, so they are kept with the unfinished estimate. */
  onChange?: (said: Said) => void;
  /** Listening, writing down or building. */
  onBusy?: (busy: boolean) => void;
}) {
  const [text, setText] = useState(start.text);
  const [speechLang, setSpeechLang] = useState<Lang>(lang);
  const [note, setNote] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [assumptions, setAssumptions] = useState<string[]>(start.assumptions);
  const [question, setQuestion] = useState(start.question);
  // One question per estimate at most: once it's been asked, building again never asks another.
  const asked = useRef(start.asked);
  const [pending, startTransition] = useTransition();
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (seed?.text) setText(seed.text.slice(0, 4000));
  }, [seed]);
  const addText = (more: string) => {
    const m = more.trim();
    if (m) setText((s) => (s.trim() ? `${s.trimEnd()} ${m}` : m));
  };

  const { mode, listening, transcribing, interim, toggle } = useDictation({
    t, serverVoice, speechLang, onText: addText, onError: (m) => setNote({ kind: "error", text: m }),
  });
  const toggleMic = () => {
    if (!listening) setNote(null);
    toggle();
  };

  const build = () => {
    if (!hasCustomer) {
      setNote({ kind: "error", text: t.aiPickCustomer });
      return;
    }
    if (listening) toggleMic();
    setNote(null);
    setAssumptions([]);
    setQuestion("");
    startTransition(async () => {
      const res = await draftEstimate(text, customerLang, asked.current);
      if (!res.ok) {
        const msg = res.problem === "tooShort" ? t.aiErrShort : res.problem === "busy" ? t.aiErrBusy : t.aiErrOff;
        setNote({ kind: "error", text: msg });
        return;
      }
      onResult(res);
      setAssumptions(res.assumptions);
      setQuestion(res.question);
      if (res.question) asked.current = res.question;
      if (!res.rows.length) {
        if (!res.question) setNote({ kind: "error", text: t.aiErrShort });
        return;
      }
      const noPrice = res.rows.filter((r) => !r.price).map((r) => r.description);
      setNote({
        kind: "ok",
        text: [t.aiDone, ...res.summaries, ...(noPrice.length ? [t.aiNeedPrice.replace("{lines}", () => noPrice.join(", "))] : [])].join("\n"),
      });
    });
  };

  const busy = listening || transcribing;
  useEffect(() => onChange?.({ text, assumptions, question, asked: asked.current }), [text, assumptions, question, onChange]);
  useEffect(() => onBusy?.(busy || pending), [busy, pending, onBusy]);

  return (
    <section id="ai-draft" className="card space-y-3 border-brand/40 bg-brand-light/40">
      <div>
        <h2 className="text-[17px] font-bold">🎙️ {t.aiTitle}</h2>
        <p className="text-sm text-gray-600">{t.aiHelp}</p>
      </div>
      <label htmlFor="ai-text" className="sr-only">{t.aiTitle}</label>
      <textarea id="ai-text" rows={4} className="field-input" value={listening && interim ? `${text} ${interim}`.trim() : text}
        placeholder={t.aiPlaceholder} maxLength={4000} readOnly={busy}
        onChange={(e) => setText(e.target.value)} />
      {mode === "browser" && !listening && (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-gray-600">{t.aiSpeakIn}:</span>
          {(["es", "en"] as const).map((l) => (
            <button key={l} type="button" aria-pressed={speechLang === l} onClick={() => setSpeechLang(l)}
              className={`rounded-full px-3 py-1 font-semibold ${speechLang === l ? "bg-brand text-white" : "bg-white text-gray-700 border border-line"}`}>
              {l === "es" ? "Español" : "English"}
            </button>
          ))}
        </div>
      )}
      {listening && <p className="text-sm font-semibold text-brand-dark" aria-live="polite">● {t.aiListening}</p>}
      {transcribing && <p className="text-sm font-semibold text-brand-dark" aria-live="polite">{t.aiTranscribing}</p>}
      <div className="grid grid-cols-[auto_1fr] gap-2.5">
        {mode && (
          <button type="button" onClick={toggleMic} aria-pressed={listening} disabled={transcribing}
            className={`rounded-xl border px-4 py-3 font-bold ${listening ? "border-red-300 bg-red-50 text-red-700" : "border-brand/40 bg-white text-brand-dark"}`}>
            {listening ? `■ ${t.aiStop}` : `🎙️ ${t.aiTalk}`}
          </button>
        )}
        <button type="button" className="btn-primary" onClick={build} disabled={pending || transcribing || text.trim().length === 0}>
          {pending ? t.aiBuilding : `✨ ${t.aiBuild}`}
        </button>
      </div>
      {note && (
        <p role={note.kind === "error" ? "alert" : "status"}
          className={`whitespace-pre-line text-sm font-medium ${note.kind === "error" ? "text-red-600" : "text-brand-dark"}`}>
          {note.text}
        </p>
      )}
      {question && (
        <div role="status" className="rounded-xl bg-amber-50 p-3 text-amber-900" data-testid="ai-question">
          <p className="font-semibold">{question}</p>
          <p className="mt-1 text-sm">{t.aiAnswerHow}</p>
        </div>
      )}
      {assumptions.length > 0 && (
        <div className="rounded-xl bg-white p-3 text-sm text-gray-700" data-testid="ai-assumed">
          <p className="font-semibold">{t.aiAssumed}</p>
          <ul className="mt-1 list-disc pl-5">
            {assumptions.map((a) => <li key={a}>{a}</li>)}
          </ul>
          <p className="mt-2 text-xs text-gray-500">{t.aiAssumedFix}</p>
        </div>
      )}
    </section>
  );
}

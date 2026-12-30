"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { Dict, Lang } from "@/lib/dictionary";
import type { DraftResult } from "@/lib/packs/draft";
import { NOTHING_SAID, type Said } from "@/lib/estimate-drafts";
import { canSpeak, micAllowed, playOutLoud, speakOnDevice, unlockVoice } from "@/lib/device-voice";
import { TELL_ME, jobChoices } from "@/config/tell-me";
import { tradeLabel, type TradeKey } from "@/config/trades";
import { useDictation } from "@/components/useDictation";
import { draftEstimate } from "./ai-actions";

export function AiDraft({
  t,
  lang,
  serverVoice,
  customerLang,
  hasCustomer,
  trades,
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
  /** The business's kinds of work, for the reminder of what to say. */
  trades: TradeKey[];
  /** Puts the lines on the estimate; returns the ones that still need the owner's price. */
  onResult: (r: DraftResult) => string[];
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
  const [trade, setTrade] = useState<TradeKey>(trades[0] ?? "other");
  const jobs = jobChoices(trades);
  const tell = TELL_ME[trade][lang];
  // The reminder and the question are said out loud too, for owners who'd rather listen.
  const cut = useRef<(() => void) | null>(null);
  const hush = () => {
    const c = cut.current;
    cut.current = null;
    c?.();
    micAllowed();
  };
  useEffect(() => () => {
    const c = cut.current;
    cut.current = null;
    c?.();
    micAllowed();
  }, []);
  const say = (words: string) => {
    hush();
    if (!canSpeak()) return;
    playOutLoud();
    const stop = speakOnDevice(words, lang, () => {
      if (cut.current !== stop) return;
      cut.current = null;
      micAllowed();
    });
    cut.current = stop;
  };
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (seed?.text) setText(seed.text.slice(0, 4000));
  }, [seed]);
  // Answering the question: the words go in the box and the estimate is built again by itself.
  const [answering, setAnswering] = useState(false);
  const answer = useRef("");
  const join = (s: string, m: string) => (s.trim() ? `${s.trimEnd()} ${m}` : m);
  const addText = (more: string) => {
    const m = more.trim();
    if (!m) return;
    if (answering) answer.current = join(answer.current, m);
    else setText((s) => join(s, m));
  };

  const { mode, listening, transcribing, interim, toggle } = useDictation({
    t, serverVoice, speechLang, onText: addText,
    onEnd: () => {
      if (!answering) return;
      setAnswering(false);
      if (!answer.current) return setNote({ kind: "error", text: t.voiceNothing });
      // On its own line, so the AI can tell the answer from the job.
      const all = `${text.trimEnd()}\n${answer.current}`.slice(0, 4000);
      setText(all);
      build(all);
    },
    onError: (m) => {
      setAnswering(false);
      setNote({ kind: "error", text: m });
    },
  });
  const toggleMic = () => {
    if (!listening) {
      hush();
      setNote(null);
    }
    toggle();
  };
  const busy = listening || transcribing;
  const tapAnswer = () => {
    if (!listening) {
      answer.current = "";
      setAnswering(true);
    }
    toggleMic();
    // Building again starts by itself after this, and its answer may be spoken. Not before
    // recording: an iPhone's voice leaves an open microphone deaf.
    if (listening) unlockVoice();
  };

  const build = (job = text) => {
    if (!hasCustomer) {
      setNote({ kind: "error", text: t.aiPickCustomer });
      return;
    }
    if (listening) toggleMic();
    setNote(null);
    setAssumptions([]);
    setQuestion("");
    startTransition(async () => {
      const res = await draftEstimate(job, customerLang, asked.current);
      if (!res.ok) {
        const msg = res.problem === "tooShort" ? t.aiErrShort : res.problem === "busy" ? t.aiErrBusy : t.aiErrOff;
        setNote({ kind: "error", text: msg });
        return;
      }
      const noPrice = onResult(res);
      setAssumptions(res.assumptions);
      setQuestion(res.question);
      if (res.question) {
        asked.current = res.question;
        say(res.question);
      }
      if (!res.rows.length) {
        if (!res.question) setNote({ kind: "error", text: t.aiErrShort });
        return;
      }
      setNote({
        kind: "ok",
        text: [t.aiDone, ...res.summaries, ...(noPrice.length ? [t.aiNeedPrice.replace("{lines}", () => noPrice.join(", "))] : [])].join("\n"),
      });
    });
  };

  useEffect(() => onChange?.({ text, assumptions, question, asked: asked.current }), [text, assumptions, question, onChange]);
  useEffect(() => onBusy?.(busy || pending), [busy, pending, onBusy]);

  return (
    <section id="ai-draft" className="card space-y-3 border-brand/40 bg-brand-light/40">
      <div>
        <h2 className="text-[17px] font-bold">🎙️ {t.aiTitle}</h2>
        <p className="text-sm text-gray-600">{t.aiHelp}</p>
      </div>
      <div className="space-y-2 rounded-xl bg-white p-3" data-testid="ai-tell">
        {jobs.length > 1 && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.aiJobKind}>
            {jobs.map((k) => (
              <button key={k} type="button" aria-pressed={k === trade} onClick={() => setTrade(k)}
                className={`rounded-full px-3 py-1.5 text-[13px] font-bold ${k === trade ? "bg-brand text-white" : "bg-[#eef1ef] text-muted"}`}>
                {tradeLabel(lang, k)}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-start gap-2">
          <div className="flex-1">
            <p className="text-sm font-bold">{t.aiTell}</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[15px]">
              {tell.map((x) => <li key={x}>{x}</li>)}
            </ul>
          </div>
          <button type="button" onClick={() => say(`${t.aiTell} ${tell.join(", ")}.`)} disabled={busy} aria-label={t.aiHear}
            className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-brand/40 bg-white text-xl disabled:opacity-50">
            <span aria-hidden="true">🔊</span>
          </button>
        </div>
      </div>
      <label htmlFor="ai-text" className="sr-only">{t.aiTitle}</label>
      <textarea id="ai-text" rows={4} className="field-input" value={listening && interim && !answering ? `${text} ${interim}`.trim() : text}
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
          <button type="button" data-guide="talk" onClick={toggleMic} aria-pressed={listening && !answering} disabled={transcribing || answering || pending}
            className={`rounded-xl border px-4 py-3 font-bold ${listening && !answering ? "border-red-300 bg-red-50 text-red-700" : "border-brand/40 bg-white text-brand-dark"}`}>
            {listening && !answering ? `■ ${t.aiStop}` : `🎙️ ${t.aiTalk}`}
          </button>
        )}
        <button type="button" data-guide="build" className="btn-primary" onClick={() => {
          unlockVoice();
          build();
        }} disabled={pending || transcribing || answering || text.trim().length === 0}>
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
          {!mode && <p className="mt-1 text-sm">{t.aiAnswerHow}</p>}
          {answering && interim && <p className="mt-1 text-sm">“{interim}”</p>}
          <div className="mt-2 flex gap-2">
            {mode && (
              <button type="button" data-guide="answer" onClick={tapAnswer} disabled={transcribing || (listening && !answering)} aria-pressed={answering}
                className={`min-h-11 flex-1 rounded-xl border px-4 font-bold disabled:opacity-60 ${answering ? "border-red-300 bg-red-50 text-red-700" : "border-amber-300 bg-white text-amber-900"}`}>
                {answering ? `■ ${t.voiceDone}` : `🎙️ ${t.aiAnswer}`}
              </button>
            )}
            <button type="button" disabled={busy} onClick={() => {
              hush();
              setQuestion("");
            }} className="min-h-11 rounded-xl px-4 font-bold text-amber-900 underline disabled:opacity-50">
              {t.aiSkip}
            </button>
          </div>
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

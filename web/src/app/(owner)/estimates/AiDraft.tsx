"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { Dict } from "@/lib/dictionary";
import type { DraftResult } from "@/lib/packs/draft";
import { draftEstimate } from "./ai-actions";

// The browser's own dictation (free; Chrome, Android and iPhone Safari support it).
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function AiDraft({
  t,
  customerLang,
  hasCustomer,
  onResult,
}: {
  t: Dict;
  customerLang: "en" | "es";
  hasCustomer: boolean;
  onResult: (r: DraftResult) => void;
}) {
  const [text, setText] = useState("");
  const [interim, setInterim] = useState("");
  const [listening, setListening] = useState(false);
  const [canDictate, setCanDictate] = useState(false);
  const [note, setNote] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [confirm, setConfirm] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const rec = useRef<Recognition | null>(null);

  // Only known after the page loads in the browser.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setCanDictate(recognitionCtor() !== null), []);
  useEffect(() => () => rec.current?.stop(), []);

  const toggleMic = () => {
    if (listening) {
      rec.current?.stop();
      return;
    }
    const Ctor = recognitionCtor();
    if (!Ctor) {
      setNote({ kind: "error", text: t.aiNoMic });
      return;
    }
    const r = new Ctor();
    r.lang = "es-US";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let finalText = "";
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript;
        else live += res[0].transcript;
      }
      if (finalText) setText((s) => (s ? `${s.trimEnd()} ${finalText.trim()}` : finalText.trim()));
      setInterim(live);
    };
    r.onend = () => {
      setListening(false);
      setInterim("");
    };
    r.onerror = () => {
      setListening(false);
      setInterim("");
      setNote({ kind: "error", text: t.aiNoMic });
    };
    rec.current = r;
    setNote(null);
    try {
      r.start();
      setListening(true);
    } catch {
      setNote({ kind: "error", text: t.aiNoMic });
    }
  };

  const build = () => {
    if (!hasCustomer) {
      setNote({ kind: "error", text: t.aiPickCustomer });
      return;
    }
    rec.current?.stop();
    setNote(null);
    setConfirm([]);
    startTransition(async () => {
      const res = await draftEstimate(text, customerLang);
      if (!res.ok) {
        const msg = res.problem === "tooShort" ? t.aiErrShort : res.problem === "busy" ? t.aiErrBusy : t.aiErrOff;
        setNote({ kind: "error", text: msg });
        return;
      }
      onResult(res);
      setConfirm(res.toConfirm);
      setNote({ kind: "ok", text: [t.aiDone, ...res.summaries].join("\n") });
    });
  };

  return (
    <section className="card space-y-3 border-brand/40 bg-brand-light/40">
      <div>
        <h2 className="text-[17px] font-bold">🎙️ {t.aiTitle}</h2>
        <p className="text-sm text-gray-600">{t.aiHelp}</p>
      </div>
      <label htmlFor="ai-text" className="sr-only">{t.aiTitle}</label>
      <textarea id="ai-text" rows={4} className="field-input" value={listening && interim ? `${text} ${interim}`.trim() : text}
        placeholder={t.aiPlaceholder} maxLength={4000} readOnly={listening}
        onChange={(e) => setText(e.target.value)} />
      {listening && <p className="text-sm font-semibold text-brand-dark" aria-live="polite">● {t.aiListening}</p>}
      <div className="grid grid-cols-[auto_1fr] gap-2.5">
        {canDictate && (
          <button type="button" onClick={toggleMic} aria-pressed={listening}
            className={`rounded-xl border px-4 py-3 font-bold ${listening ? "border-red-300 bg-red-50 text-red-700" : "border-brand/40 bg-white text-brand-dark"}`}>
            {listening ? `■ ${t.aiStop}` : `🎙️ ${t.aiTalk}`}
          </button>
        )}
        <button type="button" className="btn-primary" onClick={build} disabled={pending || text.trim().length === 0}>
          {pending ? t.aiBuilding : `✨ ${t.aiBuild}`}
        </button>
      </div>
      {note && (
        <p role={note.kind === "error" ? "alert" : "status"}
          className={`whitespace-pre-line text-sm font-medium ${note.kind === "error" ? "text-red-600" : "text-brand-dark"}`}>
          {note.text}
        </p>
      )}
      {confirm.length > 0 && (
        <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-semibold">{t.aiConfirm}</p>
          <ul className="mt-1 list-disc pl-5">
            {confirm.map((q) => <li key={q}>{q}</li>)}
          </ul>
        </div>
      )}
    </section>
  );
}

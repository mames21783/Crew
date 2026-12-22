"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { Dict, Lang } from "@/lib/dictionary";
import type { DraftResult } from "@/lib/packs/draft";
import { draftEstimate } from "./ai-actions";

// Two ways to listen:
// - "server": record the audio and send it to /api/transcribe (Deepgram), which
//   handles Spanish, English and a mix of both. Used when the app has a Deepgram key.
// - "browser": the browser's own dictation, in one language the owner picks.

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
};
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function canRecord(): boolean {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
}

function recordingType(): string {
  for (const t of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    if (MediaRecorder.isTypeSupported?.(t)) return t;
  }
  return "";
}

const MAX_SECONDS = 180;

export function AiDraft({
  t,
  lang,
  serverVoice,
  customerLang,
  hasCustomer,
  onResult,
  seed,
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
}) {
  const [text, setText] = useState("");
  const [interim, setInterim] = useState("");
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [mode, setMode] = useState<"server" | "browser" | null>(null);
  const [speechLang, setSpeechLang] = useState<Lang>(lang);
  const [note, setNote] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [confirm, setConfirm] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const rec = useRef<Recognition | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Only known after the page loads in the browser.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMode(serverVoice && canRecord() ? "server" : recognitionCtor() ? "browser" : null);
  }, [serverVoice]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (seed?.text) setText(seed.text.slice(0, 4000));
  }, [seed]);
  useEffect(() => () => {
    rec.current?.stop();
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  const addText = (more: string) => {
    const m = more.trim();
    if (m) setText((s) => (s.trim() ? `${s.trimEnd()} ${m}` : m));
  };

  const startServer = async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setNote({ kind: "error", text: t.aiMicBlocked });
      return;
    }
    const type = recordingType();
    const r = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream);
    const chunks: Blob[] = [];
    r.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
    r.onstop = async () => {
      stream.getTracks().forEach((tr) => tr.stop());
      if (stopTimer.current) clearTimeout(stopTimer.current);
      setListening(false);
      const blob = new Blob(chunks, { type: (r.mimeType || type || "audio/webm").split(";")[0] });
      if (blob.size === 0) return;
      setTranscribing(true);
      try {
        const res = await fetch("/api/transcribe", { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
        const data = (await res.json()) as { ok: boolean; text?: string; problem?: string };
        if (data.ok) addText(data.text ?? "");
        else setNote({ kind: "error", text: data.problem === "busy" ? t.aiErrBusy : t.aiErrOff });
      } catch {
        setNote({ kind: "error", text: t.aiErrBusy });
      } finally {
        setTranscribing(false);
      }
    };
    recorder.current = r;
    r.start();
    setListening(true);
    stopTimer.current = setTimeout(() => r.state === "recording" && r.stop(), MAX_SECONDS * 1000);
  };

  const startBrowser = () => {
    const Ctor = recognitionCtor();
    if (!Ctor) {
      setNote({ kind: "error", text: t.aiNoMic });
      return;
    }
    const r = new Ctor();
    r.lang = speechLang === "es" ? "es-US" : "en-US";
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
      addText(finalText);
      setInterim(live);
    };
    r.onend = () => {
      setListening(false);
      setInterim("");
    };
    r.onerror = (e) => {
      setListening(false);
      setInterim("");
      setNote({ kind: "error", text: e?.error === "not-allowed" ? t.aiMicBlocked : t.aiNoMic });
    };
    rec.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      setNote({ kind: "error", text: t.aiNoMic });
    }
  };

  const toggleMic = () => {
    if (listening) {
      if (mode === "server") recorder.current?.stop();
      else rec.current?.stop();
      return;
    }
    setNote(null);
    if (mode === "server") void startServer();
    else startBrowser();
  };

  const build = () => {
    if (!hasCustomer) {
      setNote({ kind: "error", text: t.aiPickCustomer });
      return;
    }
    if (listening) toggleMic();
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

  const busy = listening || transcribing;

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

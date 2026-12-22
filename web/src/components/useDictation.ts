"use client";

import { useEffect, useRef, useState } from "react";
import type { Dict, Lang } from "@/lib/dictionary";
import { micAllowed } from "@/lib/device-voice";

// Say something short to the app. Two ways to listen:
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

export function useDictation({ t, serverVoice, speechLang, onText, onEnd, onError }: {
  t: Dict;
  /** True when the app can send recordings to the speech-to-text service. */
  serverVoice: boolean;
  /** Only used by the browser's own dictation. */
  speechLang: Lang;
  /** Words as they're understood; can come more than once for one recording. */
  onText: (text: string) => void;
  /** Listening is over and every word was handed over. Not called after an error. */
  onEnd?: () => void;
  onError: (message: string) => void;
}) {
  /** Null until the page loads in the browser, and when this device can't listen. */
  const [mode, setMode] = useState<"server" | "browser" | null>(null);
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [interim, setInterim] = useState("");
  const rec = useRef<Recognition | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gone = useRef(false);
  // The newest callbacks: a recording can end several renders after it started.
  const now = useRef({ onText, onEnd, onError });
  useEffect(() => {
    now.current = { onText, onEnd, onError };
  });

  // Only known after the page loads in the browser.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMode(serverVoice && canRecord() ? "server" : recognitionCtor() ? "browser" : null);
  }, [serverVoice]);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      rec.current?.stop();
      if (recorder.current?.state === "recording") recorder.current.stop();
    };
  }, []);

  const startServer = async () => {
    let stream: MediaStream;
    try {
      micAllowed();
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      now.current.onError(t.aiMicBlocked);
      return;
    }
    const type = recordingType();
    const r = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream);
    const chunks: Blob[] = [];
    r.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
    r.onstop = async () => {
      stream.getTracks().forEach((tr) => tr.stop());
      if (stopTimer.current) clearTimeout(stopTimer.current);
      if (gone.current) return; // left the page: nobody is waiting for the words
      setListening(false);
      const blob = new Blob(chunks, { type: (r.mimeType || type || "audio/webm").split(";")[0] });
      if (blob.size === 0) return;
      setTranscribing(true);
      try {
        const res = await fetch("/api/transcribe", { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
        const data = (await res.json()) as { ok: boolean; text?: string; problem?: string };
        if (gone.current) return;
        if (data.ok) {
          now.current.onText(data.text ?? "");
          now.current.onEnd?.();
        } else now.current.onError(data.problem === "busy" ? t.aiErrBusy : t.aiErrOff);
      } catch {
        if (!gone.current) now.current.onError(t.aiErrBusy);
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
      now.current.onError(t.aiNoMic);
      return;
    }
    const r = new Ctor();
    r.lang = speechLang === "es" ? "es-US" : "en-US";
    r.continuous = true;
    r.interimResults = true;
    let failed = false;
    r.onresult = (e) => {
      let finalText = "";
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript;
        else live += res[0].transcript;
      }
      now.current.onText(finalText);
      setInterim(live);
    };
    r.onend = () => {
      setListening(false);
      setInterim("");
      if (!failed && !gone.current) now.current.onEnd?.();
    };
    r.onerror = (e) => {
      failed = true;
      setListening(false);
      setInterim("");
      now.current.onError(e?.error === "not-allowed" ? t.aiMicBlocked : t.aiNoMic);
    };
    rec.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      now.current.onError(t.aiNoMic);
    }
  };

  /** Start listening, or stop and hand over what was said. */
  const toggle = () => {
    if (listening) {
      if (mode === "server") recorder.current?.stop();
      else rec.current?.stop();
      return;
    }
    if (mode === "server") void startServer();
    else startBrowser();
  };

  return { mode, listening, transcribing, interim, toggle };
}

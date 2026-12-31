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

/** How this device can listen, if at all. Only the browser knows, so not while the page is being made on the server. */
export function listeningMode(serverVoice: boolean): "server" | "browser" | null {
  return serverVoice && canRecord() ? "server" : recognitionCtor() ? "browser" : null;
}

function recordingType(): string {
  for (const t of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    if (MediaRecorder.isTypeSupported?.(t)) return t;
  }
  return "";
}

const MAX_SECONDS = 180;
/** A microphone that hasn't given any sound at all for this long is opened again, this many times. */
const DEAD_MIC_MS = 700;
const MAX_REOPENS = 2;

type Mic = {
  stream: MediaStream;
  /** Not one sound came in since it opened. A quiet room still hisses; only a dead microphone gives pure zeros. */
  silent: () => boolean;
  close: () => void;
};

async function openMic(): Promise<Mic> {
  micAllowed();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  let ctx: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  try {
    ctx = new AudioContext();
    void ctx.resume().catch(() => {});
    analyser = ctx.createAnalyser();
    analyser.fftSize = 8192;
    ctx.createMediaStreamSource(stream).connect(analyser);
  } catch {
    // Without a meter it only goes by what the phone says about the microphone.
    analyser = null;
  }
  const buf = new Float32Array(analyser?.fftSize ?? 0);
  let heard = false;
  return {
    stream,
    silent: () => {
      if (heard) return false;
      const [track] = stream.getAudioTracks();
      if (track?.muted) return true;
      // A meter that isn't running reads zeros too: that says nothing about the microphone.
      if (!analyser || ctx?.state !== "running") return false;
      analyser.getFloatTimeDomainData(buf);
      heard = buf.some((v) => v !== 0);
      return !heard;
    },
    close: () => {
      stream.getTracks().forEach((tr) => tr.stop());
      if (ctx && ctx.state !== "closed") void ctx.close().catch(() => {});
    },
  };
}

export function useDictation({ t, serverVoice, speechLang, onText, onEnd, onError }: {
  t: Pick<Dict, "aiMicBlocked" | "aiNoMic" | "voiceMicSilent" | "aiErrBusy" | "aiErrOff">;
  /** True when the app can send recordings to the speech-to-text service. */
  serverVoice: boolean;
  /** The browser's own dictation listens for this language; the service tries it when it catches nothing. */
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
  const stopServer = useRef<(() => void) | null>(null);
  /** The microphone is being opened: a second tap must not open another. */
  const starting = useRef(false);
  const gone = useRef(false);
  // The newest callbacks: a recording can end several renders after it started.
  const now = useRef({ onText, onEnd, onError });
  useEffect(() => {
    now.current = { onText, onEnd, onError };
  });

  // Only known after the page loads in the browser.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMode(listeningMode(serverVoice));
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
    if (starting.current) return;
    starting.current = true;
    let mic: Mic;
    try {
      mic = await openMic();
    } catch {
      now.current.onError(t.aiMicBlocked);
      return;
    } finally {
      starting.current = false;
    }
    if (gone.current) return mic.close();
    const type = recordingType();
    let stopped = false;
    let tries = 0;

    const finish = async (blob: Blob, silent: boolean) => {
      setListening(false);
      if (blob.size === 0) return now.current.onError(t.voiceMicSilent);
      setTranscribing(true);
      try {
        const res = await fetch(`/api/transcribe?lang=${speechLang}`, { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
        const data = (await res.json()) as { ok: boolean; text?: string; problem?: string };
        if (gone.current) return;
        if (data.ok && !data.text && silent) now.current.onError(t.voiceMicSilent);
        else if (data.ok) {
          now.current.onText(data.text ?? "");
          now.current.onEnd?.();
        } else now.current.onError(data.problem === "busy" ? t.aiErrBusy : t.aiErrOff);
      } catch {
        if (!gone.current) now.current.onError(t.aiErrBusy);
      } finally {
        setTranscribing(false);
      }
    };

    const record = () => {
      const from = mic;
      const r = type ? new MediaRecorder(from.stream, { mimeType: type }) : new MediaRecorder(from.stream);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
      r.onstop = () => {
        clearInterval(watch);
        if (stopTimer.current) clearTimeout(stopTimer.current);
        const silent = from.silent();
        from.close();
        if (gone.current) return; // left the page: nobody is waiting for the words
        void finish(new Blob(chunks, { type: (r.mimeType || type || "audio/webm").split(";")[0] }), silent);
      };
      recorder.current = r;
      r.start();
      return r;
    };

    let r = record();
    // An iPhone that was just talking can hand over a microphone that gives no sound at all.
    // Nothing was heard yet, so nothing is lost by opening it again.
    const opened = { at: performance.now() };
    const watch = setInterval(async () => {
      if (!mic.silent()) return clearInterval(watch);
      if (starting.current || performance.now() - opened.at < DEAD_MIC_MS) return;
      if (tries >= MAX_REOPENS) return; // keep watching: a late sound still counts
      tries += 1;
      starting.current = true;
      r.ondataavailable = r.onstop = null;
      if (r.state === "recording") r.stop();
      mic.close();
      const again = await openMic().catch(() => null);
      starting.current = false;
      if (gone.current || stopped || !again) {
        clearInterval(watch);
        again?.close();
        if (stopTimer.current) clearTimeout(stopTimer.current);
        if (gone.current) return;
        setListening(false);
        return now.current.onError(t.voiceMicSilent);
      }
      mic = again;
      opened.at = performance.now();
      r = record();
    }, 100);
    stopServer.current = () => {
      stopped = true;
      if (r.state === "recording") r.stop();
    };
    setListening(true);
    stopTimer.current = setTimeout(() => stopServer.current?.(), MAX_SECONDS * 1000);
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
      if (mode === "server") stopServer.current?.();
      else rec.current?.stop();
      return;
    }
    if (mode === "server") void startServer();
    else startBrowser();
  };

  return { mode, listening, transcribing, interim, toggle };
}

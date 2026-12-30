"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { Dict, Lang } from "@/lib/dictionary";
import type { ConversationSummary, Speaker } from "@/lib/conversation";
import { unlockAloud } from "@/lib/aloud";
import { canSpeak, micAllowed, playOutLoud } from "@/lib/device-voice";
import { Fold } from "@/components/Fold";
import { useVoiceQueue } from "@/components/useVoiceQueue";
import { summarizeVisit, translateHeard } from "./conversation-actions";

// The site-visit translator. The phone sits between the owner and the customer:
// it listens, cuts the talk into short pieces at natural pauses, and shows each
// piece in both languages and says the translation out loud, so nobody has to
// read. At the end it lists everything the customer asked
// for, so nothing is left out of the estimate.
//
// Two ways to listen, like the voice estimate:
// - "server": short recordings go to /api/converse (Deepgram + Claude), which
//   hears Spanish and English at the same time and tells who is talking.
// - "browser": the phone's own dictation, one language at a time; the owner
//   taps who is talking.

type Line = { id: number; who: Speaker; text: string; translation: string; state: "working" | "done" | "failed" };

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
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia)
    && typeof (window.AudioContext ?? (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext) !== "undefined";
}

function recordingType(): string {
  for (const t of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    if (MediaRecorder.isTypeSupported?.(t)) return t;
  }
  return "";
}

/** A visit can run long; stop on our own after this, so a forgotten phone doesn't keep listening. */
const MAX_MINUTES = 45;
/** Cut a piece at a pause once someone has talked this long… */
const MIN_SPEECH_MS = 700;
/** …and the pause has lasted this long. */
const PAUSE_MS = 800;
/** Never let one piece grow past this, so the translation keeps up. */
const MAX_PIECE_MS = 10_000;
/** Pieces with less talking than this are just noise and aren't sent. */
const MIN_SEND_MS = 300;

const STORE = "cuadrix-visit-conversation";
/** After the phone stops talking, wait this long before listening again (room echo). */
const AFTER_SPEAK_MS = 400;

/** The owner turned the voice off on this phone. */
const VOICE_OFF = "cuadrix-translator-voice-off";

/**
 * iPhones and iPads: while the microphone is open the voice comes out quiet, and on
 * iOS 27 talking mutes the microphone for good (WebKit bug 218815). There we close
 * the microphone while the phone talks and open it again after.
 */
function closesMicToTalk(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

/** A microphone the phone took away (muted or ended) this long gets opened again. */
const LOST_MIC_MS = 700;

export function Conversation({
  t,
  lang,
  serverVoice,
  customerLang,
  onUse,
  call = false,
  store = STORE,
  keep = false,
  alone = false,
  onChange,
}: {
  t: Dict;
  lang: Lang;
  serverVoice: boolean;
  customerLang: "en" | "es";
  /** Hands the job description and the checklist to the estimate. */
  onUse?: (s: ConversationSummary) => void;
  /**
   * Phone or video call: the other person is heard from a speaker, so the mic
   * keeps everything (no echo cancelling), and what the owner says is spoken
   * out loud in the customer's language, for the call to carry. The customer's
   * words are only shown (saying them would send them back into the call).
   */
  call?: boolean;
  /** Where the conversation is kept until cleared (so a reload doesn't lose it). */
  store?: string;
  /** Keep it also when the phone closes the app (an unfinished estimate). */
  keep?: boolean;
  /** On its own screen, not a row inside an estimate: always open. */
  alone?: boolean;
  /** Whether there is a conversation going or waiting to be used. */
  onChange?: (going: boolean) => void;
}) {
  const [lines, setLines] = useState<Line[]>([]);
  const [listening, setListening] = useState(false);
  const [mode, setMode] = useState<"server" | "browser" | null | undefined>(undefined);
  const [who, setWho] = useState<Speaker>("customer");
  const [interim, setInterim] = useState("");
  const [note, setNote] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [summary, setSummary] = useState<ConversationSummary | null>(null);
  const [pending, startTransition] = useTransition();
  const nextId = useRef(1);
  const stopAll = useRef<(() => void) | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const otherLang: Lang = lang === "es" ? "en" : "es";
  // While the phone is talking, the mic would hear it: listening pauses until then.
  const speaking = useRef(false);
  const quietUntil = useRef(0);
  const { setMic, say, pump, hush, talking, silent } = useVoiceQueue(serverVoice);
  const [hasVoice, setHasVoice] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const voiceOnNow = useRef(true);

  const saidAloud = (l: Pick<Line, "who" | "translation">) => Boolean(l.translation) && (!call || l.who === "owner");
  const sayLine = (l: Pick<Line, "who" | "translation">) => say(l.translation, l.who === "owner" ? otherLang : lang);
  /** The owner tapped to hear a line. */
  const sayAgain = (l: Pick<Line, "who" | "translation">) => {
    unlockAloud(serverVoice);
    sayLine(l);
  };
  /** A new translation: said by itself unless the owner turned the voice off. */
  const announce = (l: Pick<Line, "who" | "translation">) => {
    if (saidAloud(l) && voiceOnNow.current) sayLine(l);
  };
  const switchVoice = () => {
    const on = !voiceOn;
    setVoiceOn(on);
    voiceOnNow.current = on;
    if (on) unlockAloud(serverVoice);
    else hush();
    try {
      if (on) localStorage.removeItem(VOICE_OFF);
      else localStorage.setItem(VOICE_OFF, "1");
    } catch {}
  };

  // Only known in the browser. Keep the conversation if the page reloads.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMode(serverVoice && canRecord() ? "server" : recognitionCtor() ? "browser" : null);
    setHasVoice(serverVoice || canSpeak());
    try {
      // A call only works out loud, so it has no off switch.
      if (!call && localStorage.getItem(VOICE_OFF)) {
        setVoiceOn(false);
        voiceOnNow.current = false;
      }
    } catch {}
    try {
      const saved = JSON.parse((keep ? localStorage : sessionStorage).getItem(store) ?? "null") as { lines?: Line[]; summary?: ConversationSummary } | null;
      if (saved?.lines?.length) {
        const kept = saved.lines.filter((l) => l.state === "done" || l.text);
        setLines(kept.map((l) => (l.state === "working" ? { ...l, state: "failed" } : l)));
        nextId.current = Math.max(0, ...kept.map((l) => l.id)) + 1;
      }
      if (saved?.summary) setSummary(saved.summary);
    } catch {}
  }, [serverVoice, store, call, keep]);
  useEffect(() => {
    try {
      const box = keep ? localStorage : sessionStorage;
      if (lines.length || summary) box.setItem(store, JSON.stringify({ lines, summary }));
      else box.removeItem(store);
    } catch {}
  }, [lines, summary, store, keep]);
  useEffect(() => onChange?.(listening || lines.length > 0 || summary !== null), [listening, lines.length, summary, onChange]);
  useEffect(() => () => stopAll.current?.(), []);
  useEffect(() => {
    // Some browsers load their voices late; asking once makes them ready for the first line.
    if (canSpeak()) window.speechSynthesis.getVoices();
  }, []);
  useEffect(() => {
    if (listening) endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [lines.length, listening]);

  const update = (id: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  const sendPiece = async (blob: Blob) => {
    const id = nextId.current++;
    setLines((ls) => [...ls, { id, who: "customer", text: "", translation: "", state: "working" }]);
    try {
      const res = await fetch(`/api/converse?lang=${lang}`, { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
      const data = (await res.json()) as { ok: boolean; text?: string; translation?: string; who?: Speaker; problem?: string };
      if (!data.ok) {
        if (data.problem === "busy") setNote({ kind: "error", text: t.aiErrBusy });
        setLines((ls) => ls.filter((l) => l.id !== id));
        return;
      }
      if (!data.text) {
        setLines((ls) => ls.filter((l) => l.id !== id));
        return;
      }
      update(id, { text: data.text, translation: data.translation ?? "", who: data.who ?? "customer", state: data.translation ? "done" : "failed" });
      announce({ who: data.who ?? "customer", translation: data.translation ?? "" });
    } catch {
      update(id, { state: "failed" });
    }
  };

  const startServer = async () => {
    type Mic = { stream: MediaStream; ctx: AudioContext; analyser: AnalyserNode; lostSince: number };
    const openMic = async (): Promise<Mic> => {
      micAllowed();
      const stream = await navigator.mediaDevices.getUserMedia({
        // On a call the customer's voice comes out of a speaker; echo cancelling would erase it.
        audio: { echoCancellation: !call, noiseSuppression: true, autoGainControl: true },
      });
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      void ctx.resume();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      ctx.createMediaStreamSource(stream).connect(analyser);
      return { stream, ctx, analyser, lostSince: 0 };
    };
    const closeMic = (m: Mic | null) => {
      m?.stream.getTracks().forEach((tr) => tr.stop());
      void m?.ctx.close();
    };
    let open: Mic | null;
    try {
      open = await openMic();
    } catch {
      setNote({ kind: "error", text: t.aiMicBlocked });
      return;
    }
    // Anything still being said would end up in the first recording.
    hush();
    const closeToTalk = closesMicToTalk();
    const buf = new Float32Array(open.analyser.fftSize);
    const type = recordingType();

    let recorder: MediaRecorder | null = null;
    let pieceStart = 0;
    let speech = 0;
    let lastVoice = 0;
    let noise = 0.01;
    let stopped = false;
    let wasMuted = false;
    // Goes up whenever the microphone closes, so a slow opening that's no longer wanted is dropped.
    let turn = 0;

    const begin = () => {
      const { stream } = open!;
      const r = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream);
      const chunks: Blob[] = [];
      const talked = { ms: 0, heardPhone: false };
      r.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
      r.onstop = () => {
        // A piece that caught the phone's own voice would be translated back: drop it.
        if (talked.heardPhone || talked.ms < MIN_SEND_MS) return;
        const blob = new Blob(chunks, { type: (r.mimeType || type || "audio/webm").split(";")[0] });
        if (blob.size > 0) void sendPiece(blob);
      };
      r.start();
      recorder = r;
      pieceStart = performance.now();
      speech = 0;
      lastVoice = pieceStart;
      return talked;
    };
    let talked = begin();

    const cut = () => {
      const old = recorder;
      talked.ms = speech;
      if (!stopped) talked = begin();
      if (old?.state === "recording") old.stop();
    };

    /** Send what was heard so far and let go of the microphone. */
    const release = () => {
      turn += 1;
      talked.ms = speech;
      speech = 0;
      if (recorder?.state === "recording") recorder.stop();
      closeMic(open);
      open = null;
    };
    const reopen = async () => {
      if (open) release();
      const mine = ++turn;
      for (const wait of [0, 800]) {
        await new Promise((ok) => setTimeout(ok, wait));
        if (stopped || mine !== turn) return;
        const m = await openMic().catch(() => null);
        if (stopped || mine !== turn) return closeMic(m);
        if (m) {
          open = m;
          talked = begin();
          return;
        }
      }
      stopAll.current?.();
      setNote({ kind: "error", text: t.convMicLost });
    };
    setMic({
      someoneTalking: () => open !== null && !speaking.current && speech > 0 && performance.now() - lastVoice < 500,
      pause: () => {
        speaking.current = true;
        if (!closeToTalk) return;
        release();
        // Be heard even with the iPhone's side switch on silent. Opening the microphone sets it back.
        playOutLoud();
      },
      resume: () => {
        speaking.current = false;
        quietUntil.current = performance.now() + AFTER_SPEAK_MS;
        if (closeToTalk) void reopen();
      },
    });

    const tick = setInterval(() => {
      pump();
      if (!open) return;
      const [track] = open.stream.getAudioTracks();
      if (speaking.current || (track && !track.muted && track.readyState === "live")) open.lostSince = 0;
      else if (!open.lostSince) open.lostSince = performance.now();
      else if (performance.now() - open.lostSince > LOST_MIC_MS) {
        release();
        void reopen();
        return;
      }
      open.analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      const level = Math.sqrt(sum / buf.length);
      // Follow the background noise slowly, so a loud yard or a quiet kitchen both work.
      noise = level < noise ? level : noise * 0.995 + level * 0.005;
      const now = performance.now();
      const muted = speaking.current || now < quietUntil.current;
      if (muted) {
        // Send what came before the phone started talking, then throw away what it hears.
        if (!wasMuted) cut();
        wasMuted = true;
        talked.heardPhone = true;
        speech = 0;
        lastVoice = now;
        pieceStart = now;
        return;
      }
      if (wasMuted) {
        wasMuted = false;
        cut();
        return;
      }
      if (level > Math.max(0.012, noise * 2.5)) {
        speech += 100;
        lastVoice = now;
      }
      if (now - pieceStart >= MAX_PIECE_MS) cut();
      else if (speech >= MIN_SPEECH_MS && now - lastVoice >= PAUSE_MS) cut();
      else if (speech === 0 && now - pieceStart >= MAX_PIECE_MS / 2) cut(); // drop long silence
    }, 100);
    const limit = setTimeout(() => {
      stopAll.current?.();
      setNote({ kind: "ok", text: t.convTimeUp });
    }, MAX_MINUTES * 60_000);

    stopAll.current = () => {
      stopped = true;
      clearInterval(tick);
      clearTimeout(limit);
      if (open) release();
      setMic(null);
      speaking.current = false;
      stopAll.current = null;
      setListening(false);
    };
    setListening(true);
  };

  const startBrowser = (speaker: Speaker) => {
    const Ctor = recognitionCtor();
    if (!Ctor) {
      setNote({ kind: "error", text: t.aiNoMic });
      return;
    }
    const r = new Ctor();
    const speakLang = speaker === "owner" ? lang : customerLang === lang ? otherLang : customerLang;
    r.lang = speakLang === "es" ? "es-US" : "en-US";
    r.continuous = true;
    r.interimResults = true;
    let ended = false;
    // While the phone talks, dictation stops, or it would write down the phone's own words.
    let held = false;
    const listenAgain = () => {
      try {
        r.start();
        return true;
      } catch {
        return false;
      }
    };
    r.onresult = (e) => {
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) {
          const said = res[0].transcript.trim();
          if (!said) continue;
          const id = nextId.current++;
          setLines((ls) => [...ls, { id, who: speaker, text: said, translation: "", state: "working" }]);
          void translateHeard(said).then(
            (out) => {
              update(id, out ? { translation: out.translation, state: "done" } : { state: "failed" });
              if (out) announce({ who: speaker, translation: out.translation });
            },
            () => update(id, { state: "failed" }),
          );
        } else live += res[0].transcript;
      }
      setInterim(live);
    };
    r.onend = () => {
      // Phones stop dictation after a quiet moment; keep going until the owner taps Terminar.
      if (!ended && (held || listenAgain())) return;
      setListening(false);
      setInterim("");
    };
    r.onerror = (e) => {
      if (e?.error === "no-speech" || e?.error === "aborted") return;
      ended = true;
      setListening(false);
      setInterim("");
      setNote({ kind: "error", text: e?.error === "not-allowed" ? t.aiMicBlocked : t.aiNoMic });
    };
    stopAll.current = () => {
      ended = true;
      r.stop();
      setMic(null);
      stopAll.current = null;
      setListening(false);
      setInterim("");
    };
    setMic({
      someoneTalking: () => false,
      pause: () => {
        held = true;
        r.stop();
      },
      resume: () => {
        setTimeout(() => {
          held = false;
          // If it's still stopping, its own onend starts it again.
          if (!ended) listenAgain();
        }, AFTER_SPEAK_MS);
      },
    });
    if (listenAgain()) setListening(true);
    else setNote({ kind: "error", text: t.aiNoMic });
  };

  const start = () => {
    setNote(null);
    // iPhones only talk by themselves after they've talked once from a tap.
    unlockAloud(serverVoice);
    if (mode === "server") void startServer();
    else startBrowser(who);
  };

  const switchSpeaker = (s: Speaker) => {
    setWho(s);
    if (listening && mode === "browser") {
      stopAll.current?.();
      startBrowser(s);
    }
  };

  const retry = (line: Line) => {
    if (!line.text) return;
    update(line.id, { state: "working" });
    void translateHeard(line.text).then(
      (out) => {
        if (!out) return update(line.id, { state: "failed" });
        const heardFrom = mode === "server" ? out.who : line.who;
        update(line.id, { translation: out.translation, who: heardFrom, state: "done" });
        announce({ who: heardFrom, translation: out.translation });
      },
      () => update(line.id, { state: "failed" }),
    );
  };

  const makeList = () => {
    stopAll.current?.();
    hush();
    setNote(null);
    startTransition(async () => {
      const res = await summarizeVisit(lines.filter((l) => l.text).map(({ who: w, text, translation }) => ({ who: w, text, translation })));
      if (!res.ok) {
        setNote({ kind: "error", text: res.problem === "tooShort" ? t.convTooShort : res.problem === "busy" ? t.aiErrBusy : t.aiErrOff });
        return;
      }
      setSummary(res.summary);
    });
  };

  const clear = () => {
    stopAll.current?.();
    hush();
    setLines([]);
    setSummary(null);
    setNote(null);
  };

  // Undefined until the browser has been asked. On its own screen, say why there's nothing here.
  if (!mode) return alone && mode === null ? <p className="card text-sm text-gray-700" role="note">{t.convNoMic}</p> : null;
  // The phone's own dictation can't tell the phone's voice from the customer's.
  if (call && mode !== "server") return <p className="card text-sm text-gray-700" role="note">{t.callNeedsServer}</p>;
  const heard = lines.filter((l) => l.text || l.state === "working");
  const working = lines.some((l) => l.state === "working");
  const lastId = heard.at(-1)?.id;
  const lastSaid = heard.findLast(saidAloud);
  // On its own screen nothing has been said yet: only one button to tap.
  const fresh = alone && !listening && heard.length === 0 && !summary;
  const langName = (l: Lang) => (l === "es" ? "Español" : "English");

  const box = (
    <section className="card space-y-3 border-brand/40 bg-brand-light/40" data-testid={call || alone ? "conversation" : undefined}>
      {call && <h2 className="text-[17px] font-bold">📞 {t.callTitle}</h2>}
      <p className="text-sm text-gray-600">{call ? t.callHelp : t.convHelp}</p>

      {/* Whoever is in front of the owner now shouldn't see, or be mixed up with, the last customer. */}
      {alone && (heard.length > 0 || summary) && !listening && (
        <button type="button" onClick={clear} data-testid="conversation-restart"
          className="w-full rounded-xl border border-line bg-white px-4 py-3 font-bold text-gray-700 active:bg-gray-50">
          🗑️ {t.convRestart}
        </button>
      )}

      {mode === "browser" && (
        <div role="group" aria-label={t.convWhoTalks} className="flex items-center gap-2 text-sm">
          <span className="text-gray-600">{t.convWhoTalks}:</span>
          {(["customer", "owner"] as const).map((s) => (
            <button key={s} type="button" aria-pressed={who === s} onClick={() => switchSpeaker(s)}
              className={`rounded-full px-3 py-1 font-semibold ${who === s ? "bg-brand text-white" : "border border-line bg-white text-gray-700"}`}>
              {s === "customer" ? `${t.convCustomer} (${langName(customerLang === lang ? otherLang : customerLang)})` : `${t.convYou} (${langName(lang)})`}
            </button>
          ))}
        </div>
      )}

      {(heard.length > 0 || listening) && (
        <div className="max-h-[55vh] space-y-2 overflow-y-auto rounded-xl bg-white p-2" aria-live="polite" data-testid="conversation-lines">
          {heard.map((l) => (
            <div key={l.id} className={`rounded-xl px-3 py-2 ${l.who === "owner" ? "ml-6 bg-gray-100" : "mr-6 bg-brand-light"}`}>
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{l.who === "owner" ? t.convYou : t.convCustomer}</p>
                {hasVoice && saidAloud(l) && l.id !== lastSaid?.id && (
                  <button type="button" onClick={() => sayAgain(l)} aria-label={t.convSayLine}
                    className="-my-2 -mr-2 grid h-11 w-11 place-items-center rounded-full text-xl active:bg-black/5">🔊</button>
                )}
              </div>
              {l.state === "working" && !l.text ? (
                <p className="text-sm text-gray-500">{t.convWorking}</p>
              ) : (
                <>
                  {l.translation && (
                    <p className={`font-semibold text-gray-900 ${l.id === lastId ? (call ? "text-2xl" : "text-xl") : "text-base"}`}>{l.translation}</p>
                  )}
                  <p className="text-sm text-gray-600">{l.text}</p>
                  {l.state === "working" && <p className="text-xs text-gray-500">{t.convWorking}</p>}
                  {l.state === "failed" && (
                    <button type="button" onClick={() => retry(l)} className="text-xs font-semibold text-red-700 underline">{t.convFailed}</button>
                  )}
                </>
              )}
            </div>
          ))}
          {listening && interim && <p className="px-3 text-sm italic text-gray-500">{interim}</p>}
          <div ref={endRef} />
        </div>
      )}
      {(listening || talking) && (talking
        ? <p className="text-sm font-semibold text-brand-dark">🔊 {t.callSpeaking}{call && <span className="font-normal text-gray-600"> {t.convVolume}</span>}</p>
        : <p className="text-sm font-semibold text-brand-dark">● {t.convListening}</p>)}
      {!listening && heard.length === 0 && <p className="text-xs text-gray-500">{t.convTell}</p>}

      {hasVoice && !call && !fresh && (
        <div className="grid grid-cols-[1fr_auto] gap-2.5">
          <button type="button" onClick={() => lastSaid && sayAgain(lastSaid)} disabled={!lastSaid || talking} data-testid="say-again"
            className="rounded-xl bg-brand px-4 py-4 text-lg font-bold text-white active:bg-brand-dark disabled:opacity-40">
            🔁 {t.convSayAgain}
          </button>
          <button type="button" role="switch" aria-checked={voiceOn} aria-label={t.convVoice} onClick={switchVoice} data-testid="voice-switch"
            className={`rounded-xl border px-4 py-3 text-sm font-bold ${voiceOn ? "border-brand/40 bg-white text-brand-dark" : "border-line bg-gray-100 text-gray-600"}`}>
            <span className="block text-2xl leading-none" aria-hidden="true">{voiceOn ? "🔊" : "🔇"}</span>
            {voiceOn ? t.convVoiceOn : t.convVoiceOff}
          </button>
        </div>
      )}

      {/* The page can't tell that the phone's volume is down, so this stays up. */}
      {hasVoice && !call && !fresh && voiceOn && lastSaid && (!silent || talking) && (
        <p className="text-sm text-gray-600">{t.convVolumeAgain}</p>
      )}

      <div className={fresh ? "grid" : "grid grid-cols-2 gap-2.5"}>
        <button type="button" onClick={listening ? () => stopAll.current?.() : start} aria-pressed={listening}
          className={fresh ? "btn-primary py-5 text-xl" : `rounded-xl border px-4 py-3 font-bold ${listening ? "border-red-300 bg-red-50 text-red-700" : "border-brand/40 bg-white text-brand-dark"}`}>
          {listening ? `■ ${t.convStop}` : heard.length ? `🎙️ ${t.convContinue}` : `🎙️ ${t.convStart}`}
        </button>
        {!fresh && (
          <button type="button" className="btn-primary" onClick={makeList} disabled={pending || working || heard.length === 0}>
            {pending ? t.convSummarizing : `📋 ${t.convSummarize}`}
          </button>
        )}
      </div>

      {silent && !talking && voiceOn && (
        <p role="alert" className="rounded-xl bg-amber-50 p-3 text-[15px] font-semibold text-amber-900">🔇 {t.convNoSound}</p>
      )}

      {note && (
        <p role={note.kind === "error" ? "alert" : "status"}
          className={`text-sm font-medium ${note.kind === "error" ? "text-red-600" : "text-brand-dark"}`}>
          {note.text}
        </p>
      )}

      {summary && (
        <div className="space-y-3 rounded-xl bg-white p-3" data-testid="conversation-summary">
          {summary.asked.length > 0 && (
            <div>
              <p className="font-bold">{t.convAsked}</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
                {summary.asked.map((a) => <li key={a}>{a}</li>)}
              </ul>
            </div>
          )}
          {summary.questions.length > 0 && (
            <div className="rounded-xl bg-amber-50 p-2.5 text-amber-900">
              <p className="font-bold">{t.convQuestions}</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
                {summary.questions.map((q) => <li key={q}>{q}</li>)}
              </ul>
            </div>
          )}
          {!onUse ? null : summary.job ? (
            <button type="button" className="btn-primary w-full" onClick={() => {
              onUse(summary);
              setNote({ kind: "ok", text: t.convUsed });
            }}>
              ✨ {t.convUse}
            </button>
          ) : (
            <p className="text-sm text-gray-600">{t.convNoJob}</p>
          )}
        </div>
      )}

      {!call && !alone && (
        <a href="/call" className="block text-sm font-semibold text-brand underline">📞 {t.callOpen}: {t.callOpenHelp}</a>
      )}

      {!alone && (heard.length > 0 || summary) && !listening && (
        <button type="button" onClick={clear} className="text-sm font-semibold text-gray-500 underline">{t.convClear}</button>
      )}
    </section>
  );
  // On a new estimate it's one row until it's needed. A conversation already started stays open.
  return call || alone ? box : (
    <Fold icon="🗣️" title={t.convTitle} sub={t.convSub} open={listening || heard.length > 0 || Boolean(summary)} testId="conversation">
      <div className="mt-2">{box}</div>
    </Fold>
  );
}

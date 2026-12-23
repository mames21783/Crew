"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { brand } from "@/config/brand";
import { CallbackDone, CallbackFields, CallbackOffer, NO_CALL, goodCall, type CallAsk } from "@/components/Callback";
import { LupeAnswer, LupeBadge, LupePassedOn, askLupe, type LupeSays } from "@/components/LupeAnswer";
import { unlockAloud } from "@/lib/aloud";
import { micAllowed } from "@/lib/device-voice";
import type { Dict, Lang } from "@/lib/dictionary";

// The Help button: on every screen. The phone's top bar, the laptop menu (right
// under Home), Home, the Help page, and the crew's own top bar.
// It opens one sheet over the screen they were on:
//   - Say what you need: talk in Spanish or English.
//   - Answer a few questions: the same, typed.
//   - Call me back: what they need, their number and a good time. (An open phone line
//     can be switched back on with brand.supportPhoneLine.)
// An owner's question goes to Lupe, the automatic helper, first, who answers in
// seconds (LupeAnswer.tsx). When a person is needed, or for the crew, it sends their words, a picture of the screen (they see it first and
// can leave it out), the page, the device and the time -> Cuadrix HQ -> Help
// requests, where the server adds a short summary in English.

// ---------------------------------------------------------------------------
// Recent errors the browser saw, sent with a report (helps find the bug).
// ---------------------------------------------------------------------------
const recentErrors: string[] = [];
if (typeof window !== "undefined" && !(window as unknown as { __cuadrixErrors?: boolean }).__cuadrixErrors) {
  (window as unknown as { __cuadrixErrors?: boolean }).__cuadrixErrors = true;
  const keep = (text: string) => {
    recentErrors.push(`${new Date().toLocaleTimeString()} ${window.location.pathname}: ${text}`.slice(0, 500));
    if (recentErrors.length > 8) recentErrors.shift();
  };
  window.addEventListener("error", (e) => keep(e.message || "error"));
  window.addEventListener("unhandledrejection", (e) => keep(`Promise: ${String((e.reason as Error)?.message ?? e.reason)}`));
}

/** A picture of the whole page as it is now, without the help sheet. Null when the browser can't. */
async function captureScreen(): Promise<Blob | null> {
  try {
    const { domToCanvas } = await import("modern-screenshot");
    const body = document.body;
    const tall = body.scrollHeight > 3000;
    const canvas = await domToCanvas(body, {
      scale: Math.min(window.devicePixelRatio || 1, tall ? 1 : 2),
      backgroundColor: getComputedStyle(body).backgroundColor || "#ffffff",
      filter: (node) => !(node instanceof HTMLElement && node.dataset.noShot !== undefined),
      maximumCanvasSize: 8000,
      timeout: 8000,
    });
    return await new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.72));
  } catch (error) {
    console.warn("screenshot failed", error);
    return null;
  }
}

/** A photo from the camera roll, made smaller (phones take 4+ MB photos). */
async function shrinkPhoto(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const ratio = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * ratio);
    canvas.height = Math.round(bitmap.height * ratio);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const out = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.8));
    return out ?? file;
  } catch {
    return file;
  }
}

type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error?: string }) => void) | null;
};

function recordingType(): string {
  for (const type of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    if (MediaRecorder.isTypeSupported?.(type)) return type;
  }
  return "";
}

type Variant = "topbar" | "side" | "home" | "page";
type View = "menu" | "talk" | "form" | "call";

export function HelpButton({ t, lang, variant, serverVoice = false, crew = false }: {
  t: Dict; lang: Lang; variant: Variant; serverVoice?: boolean;
  /** They can't open the Help page (crew, or no business yet), so nothing points there. */
  crew?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<View>("menu");
  const open = () => {
    setView("menu");
    dialog.current?.showModal();
  };
  const close = () => dialog.current?.close();

  const trigger =
    variant === "topbar" ? (
      <button type="button" onClick={open} data-testid="help-button"
        className="shrink-0 rounded-full bg-white px-3 py-1.5 text-[13px] font-extrabold text-brand shadow-sm active:bg-brand-light">
        {t.helpButton}
      </button>
    ) : variant === "side" ? (
      <button type="button" onClick={open} data-testid="help-button-side"
        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[15px] font-semibold text-ink hover:bg-page">
        <span className="w-6 text-center text-lg leading-none" aria-hidden="true">🙋</span>
        {t.helpButton}
      </button>
    ) : variant === "page" ? (
      <button type="button" onClick={open} data-testid="help-page-open" className="btn-primary">🙋 {t.helpButton}</button>
    ) : (
      <button type="button" onClick={open} data-testid="home-help"
        className="mt-3.5 flex w-full items-center gap-3 rounded-2xl border border-line bg-white px-3.5 py-3 text-left active:bg-gray-50">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-brand-light text-xl" aria-hidden="true">🙋</span>
        <span className="flex-1">
          <span className="block text-[15px] font-bold">{t.helpHomeTitle}</span>
          <span className="block text-[13px] text-muted">{t.helpHomeSub}</span>
        </span>
        <span className="rounded-full bg-brand-light px-3 py-1.5 text-sm font-bold text-brand-dark">{t.helpButton}</span>
      </button>
    );

  const digits = brand.supportPhoneLine ? brand.contactPhone.replace(/\D/g, "") : "";
  const intl = digits.length === 10 ? `1${digits}` : digits;

  return (
    <>
      {trigger}
      <dialog ref={dialog} data-no-shot aria-label={t.helpSheetTitle} data-testid="help-sheet"
        onClose={() => setView("menu")}
        className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-page p-0 text-ink backdrop:bg-black/40 sm:mx-auto sm:mb-auto sm:max-w-md sm:rounded-3xl">
        <div className="sticky top-0 z-10 flex items-center gap-2 bg-page/95 px-4 pt-4 pb-2">
          {view !== "menu" && (
            <button type="button" onClick={() => setView("menu")} className="rounded-full bg-white px-3 py-1.5 text-sm font-semibold shadow-sm">
              ‹ {t.back}
            </button>
          )}
          <h2 className="flex-1 text-lg font-extrabold">{view === "menu" ? t.helpSheetTitle : t.helpButton}</h2>
          <button type="button" onClick={close} aria-label={t.cancel} className="grid h-9 w-9 place-items-center rounded-full bg-white text-lg shadow-sm">✕</button>
        </div>
        <div className="px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          {view === "menu" ? (
            <div className="space-y-2.5">
              {!crew && (
                <div className="flex items-center gap-3 px-1 pb-1" data-testid="lupe-intro">
                  <LupeBadge big />
                  <p className="flex-1 text-sm">{t.lupeIntro}</p>
                </div>
              )}
              <button type="button" onClick={() => setView("talk")} data-testid="help-talk"
                className="flex w-full items-center gap-3.5 rounded-2xl bg-brand px-4 py-5 text-left text-white active:bg-brand-dark">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white/20 text-3xl" aria-hidden="true">🎙️</span>
                <span className="flex-1">
                  <span className="block text-[19px] font-extrabold">{t.helpTalk}</span>
                  <span className="block text-sm opacity-90">{t.helpTalkSub}</span>
                </span>
              </button>
              <button type="button" onClick={() => setView("form")} data-testid="help-form"
                className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white px-3.5 py-3 text-left active:bg-gray-50">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-brand-light text-xl" aria-hidden="true">✏️</span>
                <span className="flex-1">
                  <span className="block text-[15px] font-bold">{t.helpForm}</span>
                  <span className="block text-[13px] text-muted">{t.helpFormSub}</span>
                </span>
              </button>
              <button type="button" onClick={() => setView("call")} data-testid="help-call"
                className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white px-3.5 py-3 text-left active:bg-gray-50">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-brand-light text-xl" aria-hidden="true">📞</span>
                <span className="flex-1">
                  <span className="block text-[15px] font-bold">{t.callbackMenu}</span>
                  <span className="block text-[13px] text-muted">{t.callbackMenuSub}</span>
                </span>
              </button>
              {!crew && (
                <Link href="/learn" onClick={close} data-testid="help-learn"
                  className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white px-3.5 py-3 text-left active:bg-gray-50">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-brand-light text-xl" aria-hidden="true">🎓</span>
                  <span className="flex-1">
                    <span className="block text-[15px] font-bold">{t.learnTitle}</span>
                    <span className="block text-[13px] text-muted">{t.learnSub}</span>
                  </span>
                </Link>
              )}
              {digits && (
                <div className="pt-2">
                  <p className="mb-1.5 text-center text-[13px] font-semibold text-muted">
                    {t.helpPerson} · <a href={`tel:+${intl}`}>{brand.contactPhone}</a>
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <a href={`tel:+${intl}`} className="btn-secondary">📞 {t.helpCallUs}</a>
                    <a href={`https://wa.me/${intl}`} target="_blank" rel="noopener" className="btn-secondary">🟢 {t.helpWhatsappUs}</a>
                  </div>
                </div>
              )}
              {!crew && !digits && brand.messagePhone && (
                <p className="px-1 pt-1 text-center text-[13px] text-muted" data-testid="help-message-line">
                  {t.helpMessageLine} <a href={`tel:+1${brand.messagePhone.replace(/\D/g, "")}`} className="font-semibold whitespace-nowrap text-brand">{brand.messagePhone}</a>
                </p>
              )}
              {!crew && (
                <Link href="/help" onClick={close} className="block pt-1 text-center text-sm font-semibold text-brand">{t.helpPast} ›</Link>
              )}
            </div>
          ) : (
            <RequestForm key={view} t={t} lang={lang} talk={view !== "form"} call={view === "call"} serverVoice={serverVoice} crew={crew} onDone={close} />
          )}
        </div>
      </dialog>
    </>
  );
}

/** A random id for one open sheet. (crypto.randomUUID needs https, which a phone on a test address doesn't have.) */
function newTalkId(): string {
  const hex = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

type Kind = "problem" | "question" | "other";

/**
 * Sends one request to Cuadrix (HQ, WhatsApp and email), with the page, the device
 * and the errors this browser saw. Returns the request's id when it went, or what went wrong.
 */
export async function sendHelpRequest(v: { words: string; lang: Lang; kind?: Kind; screenshot?: Blob; photo?: Blob; talk?: string; call?: CallAsk }): Promise<{ id: string } | { problem: string }> {
  const form = new FormData();
  form.set("note", v.words);
  // "Something else" says little, so the summary decides.
  if (v.kind && v.kind !== "other") form.set("kind", v.kind);
  if (v.talk) form.set("talk", v.talk);
  if (v.call) {
    form.set("callPhone", v.call.phone);
    form.set("callTime", v.call.time);
  }
  form.set("path", window.location.pathname + window.location.search);
  form.set("title", document.title);
  form.set("lang", v.lang);
  form.set("screen", `${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio || 1}x${window.scrollY > 0 ? ` · scrolled ${Math.round(window.scrollY)}px` : ""}`);
  form.set("localTime", `${new Date().toLocaleString("en-US")} (${Intl.DateTimeFormat().resolvedOptions().timeZone})`);
  form.set("errors", recentErrors.join("\n"));
  if (v.screenshot) form.set("screenshot", v.screenshot, "screen.jpg");
  if (v.photo) form.set("photo", v.photo, "photo.jpg");
  try {
    const res = await fetch("/api/report", { method: "POST", body: form });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; id?: string; problem?: string };
    return data.ok ? { id: data.id ?? "" } : { problem: data.problem || "other" };
  } catch {
    return { problem: "other" };
  }
}

function RequestForm({ t, lang, talk, call: callFirst, serverVoice, crew, onDone }: { t: Dict; lang: Lang; talk: boolean; call: boolean; serverVoice: boolean; crew: boolean; onDone: () => void }) {
  const router = useRouter();
  // A picture of the Help page itself says nothing, so none is taken there.
  const [wantShot] = useState(() => window.location.pathname !== "/help");
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null | "taking" | "failed">(wantShot ? "taking" : null);
  const [includeShot, setIncludeShot] = useState(true);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [said, setSaid] = useState("");
  const [kind, setKind] = useState<Kind | null>(null);
  const [answers, setAnswers] = useState({ first: "", second: "" });
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [status, setStatus] = useState<"idle" | "asking" | "sending" | "sent" | "solved">("idle");
  const [says, setSays] = useState<LupeSays | null>(null);
  /** Lupe passed it to a person: "bug" when something seems broken. */
  const [passed, setPassed] = useState<"bug" | "person" | null>(null);
  const talkId = useRef("");
  const asked = useRef<string[]>([]);
  /** The boxes as they were when Lupe last read them, so the same words aren't sent twice. */
  const lastRead = useRef("");
  /** What Lupe asked back, while they answer it. */
  const [pending, setPending] = useState("");
  /** They want a person: the number and time come first. */
  const [calling, setCalling] = useState(false);
  const [call, setCall] = useState<CallAsk>(NO_CALL);
  const [calledBack, setCalledBack] = useState(false);
  const [requestId, setRequestId] = useState("");
  /** Sends a problem Lupe was still asking about, if they close the sheet instead of answering. */
  const unfinished = useRef<(() => void) | null>(null);
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const gone = useRef(false);
  const started = useRef(false);

  // Take the picture as the form opens (the sheet itself is left out of it).
  useEffect(() => {
    if (!wantShot) return;
    let alive = true;
    void captureScreen().then((blob) => alive && setShot(blob ? { blob, url: URL.createObjectURL(blob) } : "failed"));
    return () => { alive = false; };
  }, [wantShot]);

  const addText = (text: string) => {
    const v = text.trim();
    if (v) setSaid((n) => (n.trim() ? `${n.trim()} ${v}` : v));
  };

  const startServer = async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError(t.aiMicBlocked);
      return;
    }
    // They closed the sheet while the phone was asking about the microphone.
    if (gone.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    const type = recordingType();
    const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks: Blob[] = [];
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    r.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());
      if (gone.current) return;
      setListening(false);
      const blob = new Blob(chunks, { type: (r.mimeType || type || "audio/webm").split(";")[0] });
      if (blob.size === 0) return;
      setTranscribing(true);
      try {
        const res = await fetch("/api/transcribe?for=report", { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
        const data = (await res.json()) as { ok: boolean; text?: string };
        if (data.ok) addText(data.text ?? "");
        else setError(t.aiErrBusy);
      } catch {
        setError(t.aiErrBusy);
      } finally {
        setTranscribing(false);
      }
    };
    recorder.current = r;
    r.start();
    setListening(true);
    setTimeout(() => r.state === "recording" && r.stop(), 120_000);
  };

  const startBrowser = () => {
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setError(t.aiNoMic);
      return;
    }
    const r = new Ctor();
    r.lang = lang === "es" ? "es-US" : "en-US";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) addText(e.results[i][0].transcript);
    };
    r.onend = () => setListening(false);
    r.onerror = (e) => {
      setListening(false);
      setError(e?.error === "not-allowed" ? t.aiMicBlocked : t.aiNoMic);
    };
    recognition.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      setError(t.aiNoMic);
    }
  };

  const listen = () => {
    setError("");
    micAllowed();
    const canRecord = typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
    if (serverVoice && canRecord) void startServer();
    else startBrowser();
  };
  const stop = () => {
    if (recorder.current?.state === "recording") recorder.current.stop();
    else recognition.current?.stop();
  };

  // "Say what you need" was the tap, so it listens right away. Closing the sheet turns the microphone off.
  useEffect(() => {
    gone.current = false;
    if (talk && !started.current) {
      started.current = true;
      listen();
    }
    return () => {
      gone.current = true;
      unfinished.current?.();
      if (recorder.current?.state === "recording") recorder.current.stop();
      recognition.current?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const questions: { key: "first" | "second"; label: string }[] =
    pending ? [{ key: "first", label: pending }]
      : kind === "problem" ? [{ key: "first", label: t.helpQTrying }, { key: "second", label: t.helpQHappened }]
      : kind === "question" ? [{ key: "first", label: t.helpQWant }]
        : kind === "other" ? [{ key: "first", label: t.helpQOther }]
          : [];

  /** Their words exactly as given; typed answers keep the question they answer. */
  const words = () => talk
    ? said.trim() && pending ? `${pending}\n${said.trim()}` : said.trim()
    : questions.filter((q) => answers[q.key].trim()).map((q) => `${q.label}\n${answers[q.key].trim()}`).join("\n\n");

  const ask = async () => {
    const question = words();
    // A picture alone is for a person to look at.
    if (!question) return send();
    setError("");
    unlockAloud(serverVoice);
    setStatus("asking");
    talkId.current ||= newTalkId();
    const answer = await askLupe({ talk: talkId.current, question, lang, photo: Boolean(photo) });
    if (gone.current) return;
    asked.current.push(question);
    lastRead.current = JSON.stringify([said, answers]);
    unfinished.current = null;
    setPending("");
    if ("person" in answer) return send(answer.bug ? "bug" : "person");
    if (answer.asks) {
      unfinished.current = () => void sendHelpRequest({ words: asked.current.join("\n\n").slice(0, 4000), lang, kind: "problem", talk: talkId.current, ...pictures() });
    }
    setSays(answer);
    setStatus("idle");
  };

  const askAgain = () => {
    setPending(says?.asks ? says.answer : "");
    setSays(null);
    setSaid("");
    setAnswers({ first: "", second: "" });
    if (talk) listen();
  };

  const solved = () => {
    setStatus("solved");
    void fetch("/api/help/answer", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ talk: talkId.current }), keepalive: true }).catch(() => {});
    setTimeout(() => !gone.current && onDone(), 1500);
  };

  const pictures = () => ({
    screenshot: includeShot && shot && typeof shot === "object" ? shot.blob : undefined, photo: photo?.blob,
  });

  /** They want a person: ask for a number first. Lupe's answer stays part of the request. */
  const wantPerson = () => {
    if (!words() && !asked.current.length && !photo) {
      setError(t.problemErrEmpty);
      return;
    }
    setError("");
    setCalling(true);
  };

  /** To Cuadrix. `passedOn` when Lupe decided a person has to see it. */
  const send = async (passedOn?: "bug" | "person", callback?: CallAsk) => {
    setError("");
    // After Lupe: everything they asked in this sheet, plus anything not asked yet.
    const note = [...new Set([...asked.current, lastRead.current === JSON.stringify([said, answers]) ? "" : words()])].filter(Boolean).join("\n\n").slice(0, 4000);
    if (!note && !photo) {
      setError(t.problemErrEmpty);
      return;
    }
    if (callback && !goodCall(callback)) {
      setError(t.callbackBadPhone);
      return;
    }
    unfinished.current = null;
    setStatus("sending");
    const sent = await sendHelpRequest({
      words: note, lang, kind: !talk && kind ? kind : undefined, ...pictures(),
      talk: talkId.current || undefined, call: callback,
    });
    if ("problem" in sent) {
      const { problem } = sent;
      setStatus("idle");
      setSays(null);
      setError(problem === "tooMany" ? t.problemErrTooMany : problem === "notReady" ? t.problemErrNotReady : problem === "empty" ? t.problemErrEmpty : t.errorGeneric);
      return;
    }
    setRequestId(sent.id);
    setCalledBack(Boolean(callback));
    setPassed(passedOn ?? null);
    setStatus("sent");
    router.refresh();
    if (passedOn || callback) return; // stays open: read out loud, or the number to check
    setTimeout(() => !gone.current && onDone(), 2500);
  };

  if (status === "sent" && calledBack) return <CallbackDone t={t} phone={call.phone} />;
  if (status === "sent" && passed) {
    return (
      <div className="space-y-3">
        <LupePassedOn t={t} lang={lang} natural={serverVoice} bug={passed === "bug"} />
        {requestId && <CallbackOffer t={t} request={requestId} />}
      </div>
    );
  }
  if (status === "solved") {
    return <p role="status" data-testid="lupe-glad" className="rounded-2xl bg-brand-light p-4 text-center text-lg font-bold text-brand-dark">👍 {t.lupeGlad}</p>;
  }
  if (status === "asking") {
    return (
      <div role="status" data-testid="lupe-thinking" className="card flex animate-pulse items-center gap-3">
        <LupeBadge />
        <p className="flex-1 text-[16px] font-semibold">{t.lupeThinking}</p>
      </div>
    );
  }
  if (calling && status !== "sent") {
    return (
      <div className="space-y-3">
        <CallbackFields t={t} value={call} onChange={(change) => { setCall(change); setError(""); }} />
        {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
        <button type="button" onClick={() => void send(undefined, call)} disabled={status === "sending" || shot === "taking"} data-testid="callback-send" className="btn-primary">
          {status === "sending" ? t.problemSending : `📞 ${t.callbackSend}`}
        </button>
        <button type="button" onClick={() => void send()} disabled={status === "sending" || shot === "taking"} data-testid="callback-write" className="btn-secondary">
          {t.callbackWrite}
        </button>
      </div>
    );
  }
  if (says && status !== "sent") {
    return status === "sending"
      ? <p role="status" className="card text-center text-sm text-muted">{t.problemSending}</p>
      : <LupeAnswer t={t} says={says} natural={serverVoice} onSolved={solved} onAgain={askAgain} onPerson={wantPerson} onEnough={() => void send("bug")} onLeave={onDone} />;
  }
  if (status === "sent") {
    return (
      <p role="status" data-testid="problem-sent" className="rounded-2xl bg-brand-light p-4 text-center text-[15px] font-semibold text-brand-dark">
        ✅ {crew ? t.problemSentCrew : t.problemSent}
      </p>
    );
  }

  // The picture, extra photo and Send wait until there is something to send with them.
  const ready = talk ? !listening && !transcribing : kind !== null;

  return (
    <div className="space-y-3">
      {pending && talk && <p className="card text-[16px] font-semibold" data-testid="lupe-pending">{pending}</p>}
      {talk ? (
        <>
          {listening ? (
            <button type="button" onClick={stop} data-testid="help-stop"
              className="flex w-full flex-col items-center gap-2 rounded-2xl bg-white px-4 py-6 text-center">
              <span className="grid h-20 w-20 animate-pulse place-items-center rounded-full bg-red-600 text-3xl text-white" aria-hidden="true">⏹</span>
              <span className="text-lg font-extrabold">{t.problemStop}</span>
              <span className="text-sm text-muted">{callFirst ? t.callbackIntro : t.helpTalkIntro}</span>
            </button>
          ) : transcribing ? (
            <p role="status" className="card text-center text-sm text-muted">{t.problemTranscribing}</p>
          ) : (
            <div>
              <label htmlFor="help-said" className="field-label">{said ? t.helpHeard : t.problemErrEmpty}</label>
              <textarea id="help-said" data-testid="help-said" value={said} onChange={(e) => { setSaid(e.target.value); setError(""); }} rows={4} maxLength={4000} className="field-input" />
              <button type="button" onClick={listen} className="mt-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-ink shadow-sm">🎙️ {t.helpTalkMore}</button>
            </div>
          )}
        </>
      ) : (
        <>
          {!pending && <fieldset>
            <legend className="field-label">{t.helpKind}</legend>
            <div className="space-y-2">
              {([["problem", "🐞", t.helpKindProblem], ["question", "❓", t.helpKindQuestion], ["other", "💬", t.helpKindOther]] as const).map(([key, icon, label]) => (
                <button key={key} type="button" aria-pressed={kind === key} onClick={() => setKind(key)} data-testid={`help-kind-${key}`}
                  className={`flex w-full items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-[15px] font-semibold ${kind === key ? "border-brand bg-brand-light text-brand-dark" : "border-line bg-white"}`}>
                  <span aria-hidden="true">{icon}</span> {label}
                </button>
              ))}
            </div>
          </fieldset>}
          {questions.map((q) => (
            <div key={q.key}>
              <label htmlFor={`help-${q.key}`} className="field-label">{q.label}</label>
              <textarea id={`help-${q.key}`} data-testid={`help-answer-${q.key}`} value={answers[q.key]} rows={2} maxLength={1900}
                onChange={(e) => { setAnswers((a) => ({ ...a, [q.key]: e.target.value })); setError(""); }} className="field-input" />
            </div>
          ))}
        </>
      )}

      {ready && callFirst && <CallbackFields t={t} value={call} onChange={(change) => { setCall(change); setError(""); }} />}
      {ready && !pending && (
        <>
          {wantShot && (
            <div className="card">
              {shot === "taking" ? (
                <p className="text-sm text-muted">📸 {t.problemShotTaking}</p>
              ) : shot === "failed" || !shot ? (
                <p className="text-sm text-amber-800">{t.problemShotFailed}</p>
              ) : (
                <label className="flex items-start gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={shot.url} alt="" data-testid="problem-shot"
                    className={`h-32 w-20 shrink-0 rounded-lg border border-line object-cover object-top ${includeShot ? "" : "opacity-40"}`} />
                  <span className="space-y-2.5 pt-1 text-sm">
                    <span className="block">{includeShot ? (crew || callFirst ? t.problemShotGoes : t.lupeShotGoes) : t.problemShotStays}</span>
                    <span className="flex items-center gap-2 font-semibold">
                      <input type="checkbox" checked={includeShot} onChange={(e) => setIncludeShot(e.target.checked)} className="h-5 w-5 accent-[var(--color-brand)]" />
                      {t.problemShotInclude}
                    </span>
                  </span>
                </label>
              )}
            </div>
          )}

          {photo ? (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt="" className="h-14 w-14 rounded-lg border border-line object-cover" />
              <span className="flex-1 text-sm font-semibold">✓ {t.problemPhotoAdded}</span>
              <button type="button" onClick={() => setPhoto(null)} className="text-sm font-semibold text-red-700">{t.problemRemove}</button>
            </div>
          ) : (
            <label className="btn-secondary cursor-pointer text-[15px]">
              🖼️ {t.problemAddPhoto}
              <input type="file" accept="image/*" className="sr-only" onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const blob = await shrinkPhoto(file);
                setPhoto({ blob, url: URL.createObjectURL(blob) });
              }} />
            </label>
          )}
        </>
      )}

      {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
      {ready && (
        <>
          <button type="button" onClick={() => void (callFirst ? send(undefined, call) : crew ? send() : ask())} data-testid="problem-send" disabled={status === "sending" || shot === "taking"} className="btn-primary">
            {status === "sending" ? t.problemSending : callFirst ? `📞 ${t.callbackSend}` : crew ? `📨 ${t.problemSend}` : pending ? t.lupeReplySend : t.lupeAsk}
          </button>
          {!crew && !callFirst && !pending && (
            <button type="button" onClick={wantPerson} data-testid="help-skip-lupe" disabled={status === "sending" || shot === "taking"} className="btn-secondary">
              {t.lupeSkip}
            </button>
          )}
          <p className="text-center text-xs text-muted">{t.helpAlso}</p>
        </>
      )}
    </div>
  );
}

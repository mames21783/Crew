"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { brand } from "@/config/brand";
import type { Dict, Lang } from "@/lib/dictionary";

// The ❓ Help button: on the phone's top bar, the laptop side menu and Home.
// It opens one sheet with everything for getting help:
//   - Report a problem: a picture of the screen, the page, the device, the time,
//     and a note (typed or spoken, Spanish or English) -> Cuadrix HQ -> Problems.
//   - Ask a question (the Help page, answered in the app).
//   - Call or WhatsApp Cuadrix.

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

type Variant = "topbar" | "side" | "home";

export function HelpButton({ t, lang, variant, serverVoice = false }: { t: Dict; lang: Lang; variant: Variant; serverVoice?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<"menu" | "report">("menu");
  const open = () => {
    setView("menu");
    dialog.current?.showModal();
  };
  const close = () => dialog.current?.close();

  const trigger =
    variant === "topbar" ? (
      <button type="button" onClick={open} aria-label={t.helpButton} data-testid="help-button"
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full active:bg-black/10">
        <span className="grid h-[26px] w-[26px] place-items-center rounded-full border-2 border-white text-[15px] leading-none font-extrabold" aria-hidden="true">?</span>
      </button>
    ) : variant === "side" ? (
      <button type="button" onClick={open} data-testid="help-button-side"
        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[15px] font-semibold text-ink hover:bg-page">
        <span className="w-6 text-center text-lg leading-none" aria-hidden="true">❓</span>
        {t.helpReportProblem}
      </button>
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

  const digits = brand.contactPhone.replace(/\D/g, "");
  const intl = digits.length === 10 ? `1${digits}` : digits;

  return (
    <>
      {trigger}
      <dialog ref={dialog} data-no-shot aria-label={t.helpSheetTitle} data-testid="help-sheet"
        onClose={() => setView("menu")}
        className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-page p-0 text-ink backdrop:bg-black/40 sm:mx-auto sm:mb-auto sm:max-w-md sm:rounded-3xl">
        <div className="sticky top-0 z-10 flex items-center gap-2 bg-page/95 px-4 pt-4 pb-2">
          {view === "report" && (
            <button type="button" onClick={() => setView("menu")} className="rounded-full bg-white px-3 py-1.5 text-sm font-semibold shadow-sm">
              ‹ {t.back}
            </button>
          )}
          <h2 className="flex-1 text-lg font-extrabold">{view === "menu" ? t.helpSheetTitle : t.helpReportProblem}</h2>
          <button type="button" onClick={close} aria-label={t.cancel} className="grid h-9 w-9 place-items-center rounded-full bg-white text-lg shadow-sm">✕</button>
        </div>
        <div className="px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          {view === "menu" ? (
            <div className="space-y-2.5">
              <button type="button" onClick={() => setView("report")} data-testid="help-report"
                className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white px-3.5 py-3.5 text-left active:bg-gray-50">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] bg-red-50 text-2xl" aria-hidden="true">🐞</span>
                <span className="flex-1">
                  <span className="block text-[16px] font-bold">{t.helpReportProblem}</span>
                  <span className="block text-[13px] text-muted">{t.helpReportProblemSub}</span>
                </span>
              </button>
              <Link href="/help" onClick={close}
                className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white px-3.5 py-3.5 active:bg-gray-50">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] bg-brand-light text-2xl" aria-hidden="true">💬</span>
                <span className="flex-1">
                  <span className="block text-[16px] font-bold">{t.helpAsk}</span>
                  <span className="block text-[13px] text-muted">{t.helpAskSub}</span>
                </span>
              </Link>
              {digits && (
                <div className="grid grid-cols-2 gap-2.5">
                  <a href={`tel:+${intl}`} className="btn-secondary">📞 {t.helpCallUs}</a>
                  <a href={`https://wa.me/${intl}`} target="_blank" rel="noopener" className="btn-secondary">🟢 {t.helpWhatsappUs}</a>
                </div>
              )}
              {digits && <p className="text-center text-xs text-muted">{brand.name} · <a href={`tel:+${intl}`}>{brand.contactPhone}</a></p>}
            </div>
          ) : (
            <ReportForm t={t} lang={lang} serverVoice={serverVoice} onDone={close} />
          )}
        </div>
      </dialog>
    </>
  );
}

function ReportForm({ t, lang, serverVoice, onDone }: { t: Dict; lang: Lang; serverVoice: boolean; onDone: () => void }) {
  const router = useRouter();
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null | "taking" | "failed">("taking");
  const [includeShot, setIncludeShot] = useState(true);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [note, setNote] = useState("");
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const recognition = useRef<Recognition | null>(null);

  // Take the picture as the form opens (the sheet itself is left out of it).
  useEffect(() => {
    let alive = true;
    void captureScreen().then((blob) => alive && setShot(blob ? { blob, url: URL.createObjectURL(blob) } : "failed"));
    return () => { alive = false; };
  }, []);

  const addText = (text: string) => {
    const v = text.trim();
    if (v) setNote((n) => (n.trim() ? `${n.trim()} ${v}` : v));
  };

  const startServer = async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError(t.aiMicBlocked);
      return;
    }
    const type = recordingType();
    const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks: Blob[] = [];
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    r.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());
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

  const toggleMic = () => {
    setError("");
    if (listening) {
      if (recorder.current?.state === "recording") recorder.current.stop();
      else recognition.current?.stop();
      return;
    }
    const canRecord = typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
    if (serverVoice && canRecord) void startServer();
    else startBrowser();
  };

  const send = async () => {
    setError("");
    const hasShot = includeShot && shot && typeof shot === "object";
    if (!note.trim() && !hasShot && !photo) {
      setError(t.problemErrEmpty);
      return;
    }
    setStatus("sending");
    const form = new FormData();
    form.set("note", note.trim());
    form.set("path", window.location.pathname + window.location.search);
    form.set("title", document.title);
    form.set("lang", lang);
    form.set("screen", `${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio || 1}x${window.scrollY > 0 ? ` · scrolled ${Math.round(window.scrollY)}px` : ""}`);
    form.set("localTime", `${new Date().toLocaleString("en-US")} (${Intl.DateTimeFormat().resolvedOptions().timeZone})`);
    form.set("errors", recentErrors.join("\n"));
    if (hasShot) form.set("screenshot", shot.blob, "screen.jpg");
    if (photo) form.set("photo", photo.blob, "photo.jpg");
    try {
      const res = await fetch("/api/report", { method: "POST", body: form });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; problem?: string };
      if (!data.ok) {
        setStatus("idle");
        setError(data.problem === "tooMany" ? t.problemErrTooMany : data.problem === "notReady" ? t.problemErrNotReady : data.problem === "empty" ? t.problemErrEmpty : t.errorGeneric);
        return;
      }
      setStatus("sent");
      router.refresh();
      setTimeout(onDone, 2500);
    } catch {
      setStatus("idle");
      setError(t.errorGeneric);
    }
  };

  if (status === "sent") {
    return (
      <p role="status" data-testid="problem-sent" className="rounded-2xl bg-brand-light p-4 text-center text-[15px] font-semibold text-brand-dark">
        ✅ {t.problemSent}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-700">{t.problemIntro}</p>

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
              <span className="block">{includeShot ? t.problemShotGoes : t.problemShotStays}</span>
              <span className="flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={includeShot} onChange={(e) => setIncludeShot(e.target.checked)} className="h-5 w-5 accent-[var(--color-brand)]" />
                {t.problemShotInclude}
              </span>
            </span>
          </label>
        )}
      </div>

      <div>
        <label htmlFor="problem-note" className="field-label">{t.problemNoteLabel}</label>
        <textarea id="problem-note" data-testid="problem-note" value={note} onChange={(e) => setNote(e.target.value)}
          rows={4} maxLength={4000} placeholder={t.problemNotePlaceholder} className="field-input" />
        <div className="mt-2 flex items-center gap-2">
          <button type="button" onClick={toggleMic} disabled={transcribing}
            className={`rounded-full px-4 py-2 text-sm font-bold ${listening ? "bg-red-600 text-white" : "bg-white text-ink shadow-sm"}`}>
            {listening ? `⏹ ${t.problemStop}` : `🎙️ ${t.problemSpeak}`}
          </button>
          <span className="text-xs text-muted">{listening ? t.problemListening : transcribing ? t.problemTranscribing : ""}</span>
        </div>
      </div>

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

      {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
      <button type="button" onClick={send} data-testid="problem-send" disabled={status === "sending" || listening || transcribing || shot === "taking"} className="btn-primary">
        {status === "sending" ? t.problemSending : `📨 ${t.problemSend}`}
      </button>
    </div>
  );
}

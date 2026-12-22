"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { Dict } from "@/lib/dictionary";
import { sendChatMessage, type ChatProblem, type ChatState } from "../actions";

const errorKey: Record<ChatProblem, keyof Dict> = {
  nophone: "chatErrNophone", translate: "chatErrTranslate", window: "chatErrTemplate", template: "chatErrTemplate",
  number: "chatErrNumber", config: "chatErrConfig", other: "chatErrOther", demoLimit: "chatErrDemoLimit",
};

/** Remembers the owner's choice of sending voice notes, on this phone. */
const VOICE_KEY = "cuadrix-chat-voice";
const MAX_SECONDS = 120;

function canRecord(): boolean {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
}

function recordingType(): string {
  for (const t of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    if (MediaRecorder.isTypeSupported?.(t)) return t;
  }
  return "";
}

export function Composer({ customerId, hint, t, serverVoice }: { customerId: string; hint: string; t: Dict; serverVoice: boolean }) {
  const [state, action, pending] = useActionState<ChatState, FormData>(sendChatMessage, { problem: null, sentAt: 0 });
  const form = useRef<HTMLFormElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [mic, setMic] = useState(false);
  const [talk, setTalk] = useState<"idle" | "recording" | "writing">("idle");
  const [note, setNote] = useState("");
  const [voice, setVoice] = useState(true);

  // Only known in the browser, after the page loads.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMic(serverVoice && canRecord());
    setVoice(window.localStorage.getItem(VOICE_KEY) !== "0");
  }, [serverVoice]);
  useEffect(() => () => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);
  useEffect(() => {
    if (state.sentAt) {
      form.current?.reset();
      window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
    }
  }, [state.sentAt]);

  const addWords = (words: string) => {
    const el = box.current;
    if (!el || !words.trim()) return;
    el.value = el.value.trim() ? `${el.value.trimEnd()} ${words.trim()}` : words.trim();
    el.focus();
  };

  async function startTalking() {
    setNote("");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setNote(t.chatMicBlocked);
      return;
    }
    const type = recordingType();
    const r = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream);
    const chunks: Blob[] = [];
    r.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
    r.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());
      if (stopTimer.current) clearTimeout(stopTimer.current);
      const blob = new Blob(chunks, { type: (r.mimeType || type || "audio/webm").split(";")[0] });
      if (blob.size === 0) return setTalk("idle");
      setTalk("writing");
      try {
        const res = await fetch("/api/transcribe", { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
        const data = (await res.json()) as { ok: boolean; text?: string };
        if (data.ok && data.text) addWords(data.text);
        else setNote(t.chatMicFailed);
      } catch {
        setNote(t.chatMicFailed);
      } finally {
        setTalk("idle");
      }
    };
    recorder.current = r;
    r.start();
    setTalk("recording");
    stopTimer.current = setTimeout(() => r.state === "recording" && r.stop(), MAX_SECONDS * 1000);
  }

  return (
    <form ref={form} action={action}
      className="fixed inset-x-0 bottom-[calc(3.9rem+env(safe-area-inset-bottom))] z-10 mx-auto max-w-md border-t border-line bg-white px-3 pt-2 pb-2 lg:sticky lg:bottom-0 lg:mt-4 lg:max-w-none lg:rounded-t-2xl lg:border-x lg:px-4 lg:pt-3 lg:pb-4">
      <input type="hidden" name="$customer" value={customerId} />
      {state.problem && <p role="alert" className="mb-1.5 text-sm font-medium text-red-600">{String(t[errorKey[state.problem]])}</p>}
      {note && <p role="alert" className="mb-1.5 text-sm font-medium text-red-600">{note}</p>}
      <div className="flex items-end gap-2">
        {mic && (
          <button type="button" disabled={talk === "writing" || pending} data-testid="chat-talk"
            onClick={() => (talk === "recording" ? recorder.current?.stop() : startTalking())}
            aria-label={talk === "recording" ? t.chatStopTalking : t.chatTalk}
            className={`h-11 shrink-0 rounded-full px-3 text-sm font-bold disabled:opacity-60 ${talk === "recording" ? "animate-pulse bg-red-600 text-white" : "border border-line bg-white text-brand active:bg-gray-50"}`}>
            {talk === "recording" ? t.chatStopTalking : talk === "writing" ? "…" : t.chatTalk}
          </button>
        )}
        <textarea ref={box} name="text" rows={1} required maxLength={1500} placeholder={t.chatPlaceholder} aria-label={t.chatPlaceholder}
          className="field-input max-h-32 min-h-11 min-w-0 flex-1 resize-none py-2.5"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(pointer: fine)").matches) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }} />
        <button disabled={pending || talk !== "idle"} aria-label={t.chatSend}
          className="h-11 shrink-0 rounded-full bg-[#25d366] px-4 font-bold text-white active:bg-[#1da851] disabled:opacity-60">
          {pending ? "…" : t.chatSend}
        </button>
      </div>
      <label className="mt-1.5 flex items-center gap-2 text-xs font-medium text-gray-700">
        <input type="checkbox" name="voice" value="1" checked={voice} data-testid="chat-also-voice"
          onChange={(e) => {
            setVoice(e.target.checked);
            window.localStorage.setItem(VOICE_KEY, e.target.checked ? "1" : "0");
          }} className="h-4 w-4 accent-brand" />
        {t.chatAlsoVoice}
      </label>
      <p className="mt-1 text-xs text-muted">{talk === "writing" ? t.chatWritingYours : pending ? t.chatSending : hint}</p>
    </form>
  );
}

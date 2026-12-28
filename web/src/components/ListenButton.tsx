"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { speakAloud, unlockAloud } from "@/lib/aloud";
import { canSpeak, micAllowed, playOutLoud } from "@/lib/device-voice";
import type { ListenVoice } from "@/lib/listen";

const never = () => () => {};
/** Only one button on the page talks at a time. */
let stopOther: (() => void) | null = null;

const NO_SOUND = {
  es: "¿No se oye? Quite el modo silencio del teléfono, suba el volumen y toque otra vez.",
  en: "No sound? Turn off silent mode, turn up the volume and tap again.",
};

/** iPhones and iPads mute their own voice in silent mode, and never tell the page. */
const silentSwitch = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** Recordings this page already has. */
const got = new Map<string, Promise<string | null>>();

/** One piece of the page in the natural voice, as a sound the browser can play. Null when it couldn't be made. */
function recorded({ kind, token, parts }: ListenVoice, i: number, lang: "es" | "en"): Promise<string | null> {
  const { text, seal } = parts[i];
  const ready = got.get(seal);
  if (ready) return ready;
  const making = fetch("/api/listen", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, token, lang, text, seal }),
    signal: AbortSignal.timeout(15_000),
  }).then(async (res) => (res.ok ? URL.createObjectURL(await res.blob()) : null)).catch(() => null);
  got.set(seal, making);
  void making.then((url) => { if (!url) got.delete(seal); });
  return making;
}

/**
 * Big "Listen" button for customers who'd rather hear the page than read it.
 * With `voice`, a natural voice made on the server, which plays like any sound, also in
 * silent mode. Without it, or if it fails, the phone's own voice.
 */
export function ListenButton({ sentences, lang, label, stopLabel, voice, small = false }: {
  sentences: string[]; lang: "es" | "en"; label: string; stopLabel: string;
  /** From listenVoice(), on customers' pages. */
  voice?: ListenVoice;
  /** For one part of a page, next to the text it reads. */
  small?: boolean;
}) {
  const ready = useSyncExternalStore(never, canSpeak, () => false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [noSound, setNoSound] = useState(false);
  const cut = useRef<(() => void) | null>(null);

  const stop = () => {
    const c = cut.current;
    cut.current = null;
    c?.();
    setPlaying(false);
  };
  // Leaving the page stops the voice.
  useEffect(() => {
    const quiet = () => {
      const c = cut.current;
      cut.current = null;
      c?.();
      setPlaying(false);
      micAllowed();
    };
    window.addEventListener("pagehide", quiet);
    return () => {
      window.removeEventListener("pagehide", quiet);
      quiet();
    };
  }, []);

  const start = () => {
    stopOther?.();
    stopOther = stop;
    playOutLoud();
    // The natural voice, unless it just failed: iPhones only let the phone's own start from a tap.
    const natural = voice && !failed ? voice : null;
    if (natural) unlockAloud(true);
    setFailed(false);
    setNoSound(!natural && silentSwitch());
    setPlaying(true);
    const texts = natural ? natural.parts.map((p) => p.text) : sentences;
    const recording = (i: number) => (natural && natural.parts[i] ? recorded(natural, i, lang) : null);
    let n = 0;
    const next = (heard = true) => {
      if (n > 0 && !cut.current) return; // stopped
      if (!heard) setNoSound(true);
      if (n >= texts.length) {
        cut.current = null;
        micAllowed();
        setPlaying(false);
        return;
      }
      const i = n++;
      const sound = recording(i);
      void recording(i + 1); // ready by the time this one ends
      void sound?.then((url) => {
        if (url) return;
        setFailed(true);
        setNoSound(true);
      });
      cut.current = speakAloud(texts[i], lang, sound ?? false, next);
    };
    next();
  };

  if (!ready && !voice) return null;
  return (
    <div className={`font-sans print:hidden ${small ? "" : "mb-3"}`}>
      <button type="button" onClick={playing ? stop : start} aria-pressed={playing} data-testid={small ? "listen-part" : "listen"}
        className={`flex items-center ${small ? "min-h-11 gap-2 rounded-xl border px-3 py-2 text-sm font-semibold" : "w-full justify-center gap-3 rounded-2xl border-2 px-4 py-4 text-xl font-bold"} ${playing ? "border-red-300 bg-red-50 text-red-700" : "border-brand bg-brand-light text-brand-dark active:bg-white"}`}>
        <span className={`leading-none ${small ? "text-xl" : "text-3xl"}`} aria-hidden="true">{playing ? "■" : "🔊"}</span>
        {playing ? stopLabel : label}
      </button>
      {noSound && <p role="status" data-testid="listen-no-sound" className="mt-1.5 text-sm font-medium text-amber-800">{NO_SOUND[lang]}</p>}
    </div>
  );
}

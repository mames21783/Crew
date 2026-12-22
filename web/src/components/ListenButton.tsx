"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { canSpeak, playOutLoud, speakOnDevice } from "@/lib/device-voice";

const never = () => () => {};

/**
 * Big "Listen" button for customers who'd rather hear the page than read it.
 * Free: it's the phone's own voice. Hidden on the few browsers that can't talk.
 */
export function ListenButton({ sentences, lang, label, stopLabel }: { sentences: string[]; lang: "es" | "en"; label: string; stopLabel: string }) {
  const ready = useSyncExternalStore(never, canSpeak, () => false);
  const [playing, setPlaying] = useState(false);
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
    };
    window.addEventListener("pagehide", quiet);
    return () => {
      window.removeEventListener("pagehide", quiet);
      quiet();
    };
  }, []);

  const start = () => {
    playOutLoud();
    setPlaying(true);
    let n = 0;
    const next = () => {
      if (n > 0 && !cut.current) return; // stopped
      if (n >= sentences.length) {
        cut.current = null;
        setPlaying(false);
        return;
      }
      cut.current = speakOnDevice(sentences[n++], lang, next);
    };
    next();
  };

  if (!ready) return null;
  return (
    <button type="button" onClick={playing ? stop : start} aria-pressed={playing} data-testid="listen"
      className={`mb-3 flex w-full items-center justify-center gap-3 rounded-2xl border-2 px-4 py-4 text-xl font-bold print:hidden ${playing ? "border-red-300 bg-red-50 text-red-700" : "border-brand bg-brand-light text-brand-dark active:bg-white"}`}>
      <span className="text-3xl leading-none" aria-hidden="true">{playing ? "■" : "🔊"}</span>
      {playing ? stopLabel : label}
    </button>
  );
}

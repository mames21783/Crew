"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { canSpeak, micAllowed, playOutLoud, speakOnDevice } from "@/lib/device-voice";

const never = () => () => {};
/** Only one button on the page talks at a time. */
let stopOther: (() => void) | null = null;

/**
 * Big "Listen" button for customers who'd rather hear the page than read it.
 * Free: it's the phone's own voice. Hidden on the few browsers that can't talk.
 */
export function ListenButton({ sentences, lang, label, stopLabel, small = false }: {
  sentences: string[]; lang: "es" | "en"; label: string; stopLabel: string;
  /** For one part of a page, next to the text it reads. */
  small?: boolean;
}) {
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
    setPlaying(true);
    let n = 0;
    const next = () => {
      if (n > 0 && !cut.current) return; // stopped
      if (n >= sentences.length) {
        cut.current = null;
        micAllowed();
        setPlaying(false);
        return;
      }
      cut.current = speakOnDevice(sentences[n++], lang, next);
    };
    next();
  };

  if (!ready) return null;
  return (
    <button type="button" onClick={playing ? stop : start} aria-pressed={playing} data-testid={small ? "listen-part" : "listen"}
      className={`flex items-center font-sans print:hidden ${small ? "min-h-11 gap-2 rounded-xl border px-3 py-2 text-sm font-semibold" : "mb-3 w-full justify-center gap-3 rounded-2xl border-2 px-4 py-4 text-xl font-bold"} ${playing ? "border-red-300 bg-red-50 text-red-700" : "border-brand bg-brand-light text-brand-dark active:bg-white"}`}>
      <span className={`leading-none ${small ? "text-xl" : "text-3xl"}`} aria-hidden="true">{playing ? "■" : "🔊"}</span>
      {playing ? stopLabel : label}
    </button>
  );
}

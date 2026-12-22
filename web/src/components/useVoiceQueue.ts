"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { canSpeak, speakOnDevice } from "@/lib/device-voice";

/** What the voice needs to know about the microphone, so the phone never hears itself. */
export type MicGate = {
  /** Someone is in the middle of a sentence: wait a moment before talking over them. */
  someoneTalking: () => boolean;
  /** The phone is about to talk. */
  pause: () => void;
  /** The phone finished everything it had to say. */
  resume: () => void;
};

/** Never hold a translation longer than this, even if it's loud and there's no pause. */
const MAX_WAIT_MS = 4000;

/**
 * Says texts out loud one after another. While listening, the microphone's own
 * loop must call `pump` often: that's what starts a text that was waiting for a pause.
 */
export function useVoiceQueue() {
  const mic = useRef<MicGate | null>(null);
  const queue = useRef<{ text: string; lang: "es" | "en"; at: number }[]>([]);
  const cut = useRef<(() => void) | null>(null);
  const [talking, setTalking] = useState(false);

  const pump = useCallback(() => {
    const next = () => {
      if (cut.current || !queue.current.length) return;
      const waited = performance.now() - queue.current[0].at;
      if (mic.current?.someoneTalking() && waited < MAX_WAIT_MS) return;
      const item = queue.current.shift()!;
      mic.current?.pause();
      setTalking(true);
      cut.current = speakOnDevice(item.text, item.lang, () => {
        cut.current = null;
        if (queue.current.length) return next();
        setTalking(false);
        mic.current?.resume();
      });
    };
    next();
  }, []);

  const say = useCallback((text: string, lang: "es" | "en") => {
    if (!text.trim() || !canSpeak()) return;
    queue.current.push({ text, lang, at: performance.now() });
    pump();
  }, [pump]);

  /** Cut off what's being said and forget what was waiting. */
  const hush = useCallback(() => {
    queue.current = [];
    cut.current?.();
  }, []);

  /** Null when nothing is listening. */
  const setMic = useCallback((gate: MicGate | null) => {
    mic.current = gate;
  }, []);

  useEffect(() => hush, [hush]);
  return { setMic, say, pump, hush, talking };
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { prepareAloud, speakAloud } from "@/lib/aloud";
import { canSpeak, playOutLoud } from "@/lib/device-voice";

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
 * `natural` uses the voice made on the server, with the phone's own as backup.
 */
export function useVoiceQueue(natural: boolean) {
  const mic = useRef<MicGate | null>(null);
  const queue = useRef<{ text: string; lang: "es" | "en"; at: number; ready: boolean }[]>([]);
  const cut = useRef<(() => void) | null>(null);
  const [talking, setTalking] = useState(false);
  /** The last text made no sound: the screen must say so. */
  const [silent, setSilent] = useState(false);

  const pump = useCallback(() => {
    const next = () => {
      // The microphone stays open while the voice is being made.
      if (cut.current || !queue.current[0]?.ready) return;
      const waited = performance.now() - queue.current[0].at;
      if (mic.current?.someoneTalking() && waited < MAX_WAIT_MS) return;
      const item = queue.current.shift()!;
      if (mic.current) mic.current.pause();
      else playOutLoud();
      setTalking(true);
      cut.current = speakAloud(item.text, item.lang, natural, (heard) => {
        cut.current = null;
        setSilent(!heard);
        if (queue.current[0]?.ready) return next();
        setTalking(false);
        mic.current?.resume();
      });
    };
    next();
  }, [natural]);

  const say = useCallback((text: string, lang: "es" | "en") => {
    if (!text.trim() || (!natural && !canSpeak())) return;
    const item = { text, lang, at: performance.now(), ready: !natural };
    queue.current.push(item);
    if (natural) {
      void prepareAloud(text, lang).then(() => {
        item.ready = true;
        pump();
      });
    }
    pump();
  }, [pump, natural]);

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
  return { setMic, say, pump, hush, talking, silent };
}

"use client";

import { useCallback, useEffect, useRef } from "react";
import type { Lang } from "@/lib/dictionary";
import { speakAloud } from "@/lib/aloud";
import { canSpeak, micAllowed, playOutLoud } from "@/lib/device-voice";

/** Says sentences out loud, one after another. `hush` cuts it off; the microphone is free again once it ends. */
export function useSayAll(lang: Lang, serverVoice: boolean) {
  const cut = useRef<(() => void) | null>(null);

  const hush = useCallback(() => {
    const c = cut.current;
    cut.current = null;
    c?.();
  }, []);
  useEffect(() => () => {
    hush();
    micAllowed();
  }, [hush]);

  const sayAll = useCallback((sentences: string[]) => {
    hush();
    if (!serverVoice && !canSpeak()) return;
    playOutLoud();
    let n = 0;
    const next = () => {
      if (n > 0 && !cut.current) return; // stopped
      if (n >= sentences.length) {
        cut.current = null;
        micAllowed();
        return;
      }
      const s = sentences[n++];
      cut.current = speakAloud(s, lang, serverVoice, next);
    };
    next();
  }, [hush, lang, serverVoice]);

  return { sayAll, hush };
}

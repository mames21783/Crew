"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Reads the customer's message out loud in the language its label says, so nobody has to
 * read to understand. The voice is made once per language on the server and kept.
 */
export function HearButton({ messageId, lang, label, busyLabel, failedLabel }: { messageId: string; lang: "es" | "en"; label: string; busyLabel: string; failedLabel: string }) {
  const [state, setState] = useState<"idle" | "loading" | "playing" | "failed">("idle");
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => audio.current?.pause(), []);

  function player(): HTMLAudioElement {
    if (audio.current) return audio.current;
    const el = new Audio(`/api/chat-media/${messageId}?part=speech&lang=${lang}`);
    el.addEventListener("playing", () => setState("playing"));
    el.addEventListener("ended", () => setState("idle"));
    el.addEventListener("error", () => setState("failed"));
    audio.current = el;
    return el;
  }

  function play() {
    if (state === "playing" || state === "loading") {
      audio.current?.pause();
      setState("idle");
      return;
    }
    // Made and started inside the tap, so iPhones allow the sound.
    setState("loading");
    player().play().catch(() => setState("failed"));
  }

  return (
    <div className="mt-1.5">
      <button type="button" onClick={play} data-testid="chat-hear"
        className="rounded-full border border-brand/30 bg-brand-light px-3 py-1 text-[13px] font-semibold text-brand-dark active:bg-brand/20">
        {state === "loading" ? busyLabel : state === "playing" ? "⏸ " + label.replace(/^🔊\s*/, "") : label}
      </button>
      {state === "failed" && <p role="alert" className="mt-1 text-xs text-red-600">{failedLabel}</p>}
    </div>
  );
}

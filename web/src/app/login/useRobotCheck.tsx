"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { robotCheckKey } from "@/lib/env";

/** The parts of Cloudflare Turnstile used here. https://developers.cloudflare.com/turnstile/ */
type Turnstile = {
  render: (box: HTMLElement, options: Record<string, unknown>) => string | undefined;
  execute: (id: string) => void;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
/** Longest to wait when nothing is on screen to tap. */
const GIVE_UP_MS = 15_000;

let loading: Promise<Turnstile | null> | null = null;

/** Load Cloudflare's script once. Null when it can't load (no signal, blocked). */
function loadTurnstile() {
  loading ??= new Promise<Turnstile | null>((resolve) => {
    if (window.turnstile) return resolve(window.turnstile);
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => resolve(window.turnstile ?? null);
    script.onerror = () => {
      script.remove();
      loading = null; // Try again on the next tap.
      resolve(null);
    };
    document.head.appendChild(script);
  });
  return loading;
}

/**
 * The robot check on sign-in. Most people never see it; Cloudflare shows a box to
 * tap only when it isn't sure. Supabase is what enforces it (Authentication →
 * Attack Protection), so when no token comes back the code request still goes out
 * and Supabase decides. Does nothing until NEXT_PUBLIC_TURNSTILE_SITE_KEY is set.
 */
export function useRobotCheck(tapHint: string) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const finish = useRef<((token?: string) => void) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    // Get the script early so tapping "Send code" doesn't wait for it.
    if (robotCheckKey) void loadTurnstile();
    return () => {
      finish.current?.();
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = null;
    };
  }, []);

  /** A fresh one-time token, or undefined when the check is off or didn't finish. */
  const getToken = useCallback(async (): Promise<string | undefined> => {
    if (!robotCheckKey) return undefined;
    return new Promise<string | undefined>((resolve) => {
      const giveUpLater = () => {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => finish.current?.(), GIVE_UP_MS);
      };
      finish.current = (token) => {
        clearTimeout(timer.current);
        finish.current = null;
        setAsking(false);
        resolve(token);
      };
      giveUpLater();

      void loadTurnstile().then((turnstile) => {
        if (!finish.current) return;
        if (!turnstile || !box.current) return finish.current();
        try {
          if (widget.current) turnstile.reset(widget.current);
          else
            widget.current =
              turnstile.render(box.current, {
                sitekey: robotCheckKey,
                execution: "execute",
                appearance: "interaction-only",
                size: "flexible",
                theme: "light",
                language: document.documentElement.lang === "en" ? "en" : "es",
                "refresh-expired": "never",
                callback: (token: string) => finish.current?.(token),
                "before-interactive-callback": () => {
                  // There's a box to tap: take as long as they need.
                  clearTimeout(timer.current);
                  setAsking(true);
                },
                "after-interactive-callback": giveUpLater,
                "timeout-callback": () => finish.current?.(),
                "error-callback": (code: string) => {
                  console.warn("Robot check failed", code);
                  finish.current?.();
                  return true;
                },
              }) ?? null;
          if (widget.current) turnstile.execute(widget.current);
          else finish.current();
        } catch (error) {
          console.warn("Robot check failed", error);
          finish.current?.();
        }
      });
    });
  }, []);

  const robotCheck = robotCheckKey ? (
    <div data-testid="robot-check" className={asking ? "mt-4" : undefined}>
      {asking && (
        <p role="status" className="mb-2 text-sm font-medium text-gray-800">
          {tapHint}
        </p>
      )}
      <div ref={box} />
    </div>
  ) : null;

  return { robotCheck, getToken };
}

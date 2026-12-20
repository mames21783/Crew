"use client";

import { useEffect } from "react";

// Sends crashes the browser sees to Cuadrix HQ -> Errors, on every page.
// A few per page at most, and the same message only once.

const sent = new Set<string>();

/** Sends one error to HQ (also used by the error screens). */
export function reportClientError(error: unknown, digest?: string) {
  const e = error as { message?: string; stack?: string; digest?: string } | null;
  const message = String(e?.message ?? error ?? "").slice(0, 1000);
  if (!message || sent.has(message) || sent.size >= 5) return;
  sent.add(message);
  const body = JSON.stringify({
    message,
    stack: String(e?.stack ?? "").slice(0, 4000),
    path: window.location.pathname + window.location.search,
    digest: digest ?? e?.digest ?? "",
  });
  try {
    if (navigator.sendBeacon?.("/api/client-error", new Blob([body], { type: "application/json" }))) return;
  } catch { /* fall through */ }
  void fetch("/api/client-error", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
}

export function ErrorCatcher() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => reportClientError(e.error ?? e.message);
    const onRejection = (e: PromiseRejectionEvent) => reportClientError(e.reason);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}

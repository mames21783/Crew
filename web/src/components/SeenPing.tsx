"use client";

import { useEffect } from "react";

/** Tells Cuadrix the app was opened, at most once an hour per phone (for the quiet-owner alert). */
export function SeenPing() {
  useEffect(() => {
    try {
      const last = Number(localStorage.getItem("cuadrix_seen") ?? 0);
      if (Date.now() - last < 3600_000) return;
      localStorage.setItem("cuadrix_seen", String(Date.now()));
    } catch { /* private mode: ping anyway */ }
    void fetch("/api/seen", { method: "POST" }).catch(() => {});
  }, []);
  return null;
}

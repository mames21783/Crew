"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function hashHasError() {
  const hash = new URLSearchParams(window.location.hash.slice(1));
  return Boolean(hash.get("error") || hash.get("error_code"));
}

// Supabase sometimes reports a bad link after "#" in the address, which the server
// never sees. This reads it in the browser so the person still gets a clear message.
export function LinkError({ initial, linkFailed }: { initial: string | null; linkFailed: string }) {
  const fromHash = useSyncExternalStore(subscribe, hashHasError, () => false);
  const message = initial ?? (fromHash ? linkFailed : null);

  if (!message) return null;
  return (
    <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
      {message}
    </p>
  );
}

"use client";

import { useState, type ReactNode } from "react";
import { shareFileNatively } from "@/lib/store-app";

type Labels = { working: string; failed: string; shareAgain: string };

/** The file name from a Content-Disposition header, or a fallback. */
export function fileNameFrom(disposition: string | null, fallback: string): string {
  const m = disposition?.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
  return m ? decodeURIComponent(m[1]) : fallback;
}

/**
 * A file download (CSV, PDF) that never takes the app away. On a phone it opens
 * the share sheet (Save to Files, Mail, WhatsApp...), so the owner stays in Cuadrix:
 * a plain link would open a full-screen preview with no way back in the home-screen
 * app. Elsewhere the file downloads in place.
 */
export function FileButton({ href, fallbackName, labels, className, children, testId }: {
  href: string;
  fallbackName: string;
  labels: Labels;
  className?: string;
  children: ReactNode;
  testId?: string;
}) {
  const [state, setState] = useState<"idle" | "working" | "failed">("idle");
  // Safari only opens the share sheet right after a tap. If fetching the file took
  // too long, the file waits here for one more tap.
  const [ready, setReady] = useState<File | null>(null);

  const share = async (file: File): Promise<boolean> => {
    try {
      await navigator.share({ files: [file], title: file.name });
      return true;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return true; // closed the sheet
      if (e instanceof DOMException && e.name === "NotAllowedError") {
        setReady(file);
        return true;
      }
      return false;
    }
  };

  const save = (file: File) => {
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };

  const go = async () => {
    setState("working");
    setReady(null);
    try {
      const res = await fetch(href, { credentials: "same-origin", cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const file = new File([blob], fileNameFrom(res.headers.get("content-disposition"), fallbackName), { type: blob.type || "application/octet-stream" });
      // The App Store / Google Play app opens the phone's own share sheet.
      if (await shareFileNatively(file)) {
        setState("idle");
        return;
      }
      const phone = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
      if (phone && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] }) && (await share(file))) {
        setState("idle");
        return;
      }
      save(file);
      setState("idle");
    } catch {
      setState("failed");
    }
  };

  return (
    <>
      <button type="button" onClick={go} disabled={state === "working"} data-testid={testId} data-href={href} className={className}>
        {state === "working" ? labels.working : children}
      </button>
      {ready && (
        <button type="button" onClick={() => { const f = ready; setReady(null); void share(f); }} className="btn-primary mt-2 w-full">
          📤 {labels.shareAgain}
        </button>
      )}
      {state === "failed" && <p role="alert" className="mt-1 text-sm text-red-600">{labels.failed}</p>}
    </>
  );
}

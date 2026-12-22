"use client";

import { useEffect, useState } from "react";

type Preview = { channel: string; to: string; body: string };

/** Reads the message out of a WhatsApp, text or email link. */
function readLink(href: string): Preview | null {
  try {
    if (href.startsWith("https://wa.me/") || href.startsWith("https://api.whatsapp.com/")) {
      const u = new URL(href);
      return { channel: "WhatsApp", to: u.pathname.replace(/\D/g, ""), body: u.searchParams.get("text") ?? "" };
    }
    if (href.startsWith("sms:")) {
      const [to, query = ""] = href.slice(4).split("?");
      return { channel: "Texto / Text", to, body: new URLSearchParams(query.replace(/^&/, "")).get("body") ?? "" };
    }
    if (href.startsWith("mailto:")) {
      const [to, query = ""] = href.slice(7).split("?");
      const q = new URLSearchParams(query);
      const subject = q.get("subject");
      return { channel: "Email", to: decodeURIComponent(to), body: `${subject ? subject + "\n\n" : ""}${q.get("body") ?? ""}` };
    }
    if (href.startsWith("tel:")) return { channel: "Llamada / Call", to: href.slice(4), body: "" };
  } catch {
    return null;
  }
  return null;
}

/**
 * In demo mode: WhatsApp, text, email and call links show what the customer would get instead of
 * opening another app. The app still notes the estimate or invoice as sent, like the real thing.
 */
export function DemoSendGuard({ title, note, close }: { title: string; note: string; close: string }) {
  const [preview, setPreview] = useState<Preview | null>(null);
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const a = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a) return;
      const found = readLink(a.getAttribute("href") ?? "");
      if (!found) return;
      event.preventDefault(); // the link's own onClick (marking it sent) still runs
      setPreview(found);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  if (!preview) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => setPreview(null)}>
      <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}>
        <p className="text-lg font-bold">📲 {title}</p>
        <p className="mt-1 text-sm text-muted">{preview.channel}{preview.to ? ` · ${preview.to}` : ""}</p>
        {preview.body && (
          <p className="mt-3 max-h-[45dvh] overflow-y-auto rounded-2xl bg-[#e7ffdb] px-4 py-3 text-[15px] whitespace-pre-wrap wrap-anywhere">{preview.body}</p>
        )}
        <p className="mt-3 text-sm text-gray-700">{note}</p>
        <button type="button" onClick={() => setPreview(null)}
          className="mt-4 w-full rounded-2xl bg-brand py-3.5 font-bold text-white active:bg-brand-dark">
          {close}
        </button>
      </div>
    </div>
  );
}

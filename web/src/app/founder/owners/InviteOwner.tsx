"use client";

import { useState } from "react";
import { inviteLink, inviteMessage, startNames } from "@/lib/start";

/** Writes the WhatsApp message with a new owner's own setup link. Nothing is saved or sent from here. */
export function InviteOwner({ origin }: { origin: string }) {
  const [owner, setOwner] = useState("");
  const [business, setBusiness] = useState("");
  const [lang, setLang] = useState<"es" | "en">("es");
  const [copied, setCopied] = useState(false);
  const names = startNames(owner, business);
  const link = inviteLink(origin, names, lang);
  const message = inviteMessage(names, lang, link);
  return (
    <details className="card" data-testid="invite-owner">
      <summary className="cursor-pointer font-bold">✉️ Invite an owner</summary>
      <p className="mt-2 text-sm text-muted">Their link opens a welcome page with their name and guides them step by step, out loud too.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <label className="text-xs font-semibold text-muted">Owner&apos;s name
          <input className="f-input mt-1" value={owner} onChange={(e) => { setOwner(e.target.value); setCopied(false); }} placeholder="Luis" maxLength={60} />
        </label>
        <label className="text-xs font-semibold text-muted">Business name
          <input className="f-input mt-1" value={business} onChange={(e) => { setBusiness(e.target.value); setCopied(false); }} placeholder="Luis Family Construction" maxLength={80} />
        </label>
        <label className="text-xs font-semibold text-muted">Language
          <select className="f-input mt-1" value={lang} onChange={(e) => { setLang(e.target.value as "es" | "en"); setCopied(false); }}>
            <option value="es">Spanish</option>
            <option value="en">English</option>
          </select>
        </label>
      </div>
      <p className="mt-3 rounded-xl bg-[#e7f8df] p-3 text-sm break-words whitespace-pre-wrap" data-testid="invite-message">{message}</p>
      {lang === "es" && (
        <p className="mt-1.5 text-xs text-muted">In English: {inviteMessage(names, "en", "").replace("the app for your business", "the app for your business, in Spanish").trim()}</p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener" className="f-btn">Open in WhatsApp</a>
        <button type="button" className="f-btn-light" onClick={async () => {
          try {
            await navigator.clipboard.writeText(message);
            setCopied(true);
          } catch {
            window.prompt("Copy this message", message);
          }
        }}>{copied ? "✓ Copied" : "Copy message"}</button>
        <a href={`${link}&preview=1`} target="_blank" className="f-btn-light">See what they see</a>
      </div>
    </details>
  );
}

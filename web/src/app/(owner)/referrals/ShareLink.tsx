"use client";

import { useState } from "react";

export function ShareLink({ link, message, words }: { link: string; message: string; words: { whatsapp: string; copy: string; copied: string } }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-3 space-y-2">
      <p className="rounded-xl bg-gray-50 px-3 py-2 text-sm font-semibold break-all" data-testid="referral-link">{link}</p>
      <div className="flex flex-wrap gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className="btn-primary">
          {words.whatsapp}
        </a>
        <button
          type="button"
          className="btn-secondary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              // Clipboard blocked: the link is on screen to copy by hand.
            }
          }}
        >
          {copied ? `✓ ${words.copied}` : words.copy}
        </button>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import type { Dict } from "@/lib/dictionary";
import { ChatIcon, LinkIcon, MailIcon } from "@/components/Icons";

/** Opens the owner's own WhatsApp, texting or email app with the signing link. */
export function DocShare({ message, whatsappHref, smsHref, mailHref, t }: {
  /** The greeting with the link in it, for copying. */
  message: string; whatsappHref: string; smsHref: string | null; mailHref: string | null; t: Dict;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      window.prompt(t.copyLink, message);
    }
    setCopied(true);
  };
  const button = "card flex items-center gap-3 py-3 font-semibold active:bg-gray-50";
  return (
    <div className="space-y-2">
      <a href={whatsappHref} target="_blank" rel="noreferrer" className={`${button} border-[#1da851] bg-[#25d366] text-white active:bg-[#1da851]`}>
        <ChatIcon className="h-5 w-5" /> {t.sendByWhatsApp}
      </a>
      {smsHref && (
        <a href={smsHref} className={`${button} text-brand`}><ChatIcon className="h-5 w-5" /> {t.sendByText}</a>
      )}
      {mailHref && (
        <a href={mailHref} className={`${button} text-brand`}><MailIcon className="h-5 w-5" /> {t.sendByEmail}</a>
      )}
      <button type="button" onClick={copy} className={`${button} w-full text-brand`}>
        <LinkIcon className="h-5 w-5" /> {copied ? t.linkCopied : t.copyLink}
      </button>
    </div>
  );
}

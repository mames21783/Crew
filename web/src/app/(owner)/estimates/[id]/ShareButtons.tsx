"use client";

import { useState } from "react";
import type { Dict } from "@/lib/dictionary";
import { ChatIcon, EyeIcon, LinkIcon, MailIcon } from "@/components/Icons";
import { markEstimateSent } from "../actions";
import { markInvoiceSent } from "../../money/actions";

export function ShareButtons({ id, url, whatsappHref, smsHref, mailHref, t, kind = "estimate" }: {
  id: string;
  kind?: "estimate" | "invoice";
  url: string;
  whatsappHref: string;
  smsHref: string | null;
  mailHref: string | null;
  t: Dict;
}) {
  const [copied, setCopied] = useState(false);
  // Sending opens the owner's own WhatsApp, texting or email app; we only note that it went out.
  const sent = () => void (kind === "invoice" ? markInvoiceSent(id) : markEstimateSent(id));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt(t.copyLink, url);
    }
    setCopied(true);
    sent();
  };

  const button = "card flex items-center gap-3 py-3 font-semibold active:bg-gray-50";
  return (
    <div className="space-y-2">
      <a href={whatsappHref} target="_blank" rel="noreferrer" onClick={sent}
        className={`${button} border-[#1da851] bg-[#25d366] text-white active:bg-[#1da851]`}>
        <ChatIcon className="h-5 w-5" /> {t.sendByWhatsApp}
      </a>
      {smsHref ? (
        <a href={smsHref} onClick={sent} className={`${button} text-brand`}>
          <ChatIcon className="h-5 w-5" /> {t.sendByText}
        </a>
      ) : (
        <p className="text-sm text-gray-600">{t.noPhoneForText}</p>
      )}
      {mailHref && (
        <a href={mailHref} onClick={sent} className={`${button} text-brand`}>
          <MailIcon className="h-5 w-5" /> {t.sendByEmail}
        </a>
      )}
      <button type="button" onClick={copy} className={`${button} w-full text-brand`}>
        <LinkIcon className="h-5 w-5" /> {copied ? t.linkCopied : t.copyLink}
      </button>
      <a href={url} target="_blank" rel="noreferrer" className={`${button} text-brand`}>
        <EyeIcon className="h-5 w-5" /> {t.seeAsCustomer}
      </a>
    </div>
  );
}

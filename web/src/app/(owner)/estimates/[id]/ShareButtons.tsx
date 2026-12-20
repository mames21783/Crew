"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import type { Dict } from "@/lib/dictionary";
import { ChatIcon, EyeIcon, LinkIcon, MailIcon } from "@/components/Icons";
import { markEstimateSent } from "../actions";
import { markInvoiceSent } from "../../money/actions";
import { sendDocByWhatsApp } from "../../messages/actions";

const waErrors: Record<string, keyof Dict> = {
  nophone: "chatErrNophone", translate: "chatErrTranslate", window: "chatErrTemplate", template: "chatErrTemplate",
  number: "chatErrNumber", config: "chatErrConfig", other: "chatErrOther", demoLimit: "chatErrDemoLimit",
};

function CuadrixButton({ t }: { t: Dict }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending}
      className="card flex w-full items-center gap-3 border-[#1da851] bg-[#25d366] py-3 text-left text-white active:bg-[#1da851] disabled:opacity-70">
      <ChatIcon className="h-6 w-6 shrink-0" />
      <span className="flex-1">
        <span className="block font-bold">🌎 {pending ? t.chatSending : t.sendByCuadrix}</span>
        <span className="block text-[13px] font-medium opacity-95">{t.sendByCuadrixSub}</span>
      </span>
    </button>
  );
}

export function ShareButtons({ id, url, whatsappHref, smsHref, mailHref, t, kind = "estimate", cuadrix = false, waProblem }: {
  /** True when the Cuadrix WhatsApp number can send (or in the demo). */
  cuadrix?: boolean;
  /** Why the last Cuadrix WhatsApp send failed, from the page address. */
  waProblem?: string;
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
      {cuadrix && (
        <form action={sendDocByWhatsApp}>
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="$id" value={id} />
          <CuadrixButton t={t} />
        </form>
      )}
      {waProblem && waErrors[waProblem] && (
        <p role="alert" className="text-sm font-medium text-red-600">{String(t[waErrors[waProblem]])}</p>
      )}
      <a href={whatsappHref} target="_blank" rel="noreferrer" onClick={sent}
        className={cuadrix ? `${button} text-[#128c4a]` : `${button} border-[#1da851] bg-[#25d366] text-white active:bg-[#1da851]`}>
        <ChatIcon className="h-5 w-5" /> {cuadrix ? t.sendByOwnWhatsApp : t.sendByWhatsApp}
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
      <a href={`${url}?vista=1`} className={`${button} text-brand`}>
        <EyeIcon className="h-5 w-5" /> {t.seeAsCustomer}
      </a>
    </div>
  );
}

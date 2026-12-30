"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import type { Dict } from "@/lib/dictionary";
import { GuideMark } from "@/components/Guide";
import { Fold } from "@/components/Fold";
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
    <button data-guide="send" disabled={pending}
      className="card flex w-full items-center gap-3 border-[#1da851] bg-[#25d366] py-3 text-left text-white active:bg-[#1da851] disabled:opacity-70">
      <ChatIcon className="h-6 w-6 shrink-0" />
      <span className="flex-1">
        <span className="block font-bold">🌎 {pending ? t.chatSending : t.sendByCuadrix}</span>
        <span className="block text-[13px] font-medium opacity-95">{t.sendByCuadrixSub}</span>
      </span>
    </button>
  );
}

export function ShareButtons({ id, url, message, whatsappHref, smsHref, mailHref, t, kind = "estimate", cuadrix = false, waProblem, guided = false }: {
  /** Opened from the first steps, with the pointers on. */
  guided?: boolean;
  /** True when the Cuadrix WhatsApp number can send (or in the demo). */
  cuadrix?: boolean;
  /** Why the last Cuadrix WhatsApp send failed, from the page address. */
  waProblem?: string;
  id: string;
  kind?: "estimate" | "invoice";
  url: string;
  /** The greeting with the link in it. Copying gives this: a bare link pasted in an email looks like spam. */
  message: string;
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
      await navigator.clipboard.writeText(message);
    } catch {
      window.prompt(t.copyLink, message);
    }
    setCopied(true);
    sent();
  };

  const row = "card flex items-center gap-3 py-3 font-semibold text-brand active:bg-gray-50";
  const half = "card flex min-h-14 items-center justify-center gap-2 px-2 py-3 text-center font-bold leading-tight text-brand active:bg-gray-50";
  const problem = waProblem ? waErrors[waProblem] : undefined;
  return (
    <div className="space-y-2" data-testid="share">
      {cuadrix ? (
        <form action={sendDocByWhatsApp}>
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="$id" value={id} />
          {guided && <GuideMark />}
          <CuadrixButton t={t} />
        </form>
      ) : (
        <a href={whatsappHref} data-guide="send" target="_blank" rel="noreferrer" onClick={sent}
          className="card flex items-center gap-3 border-[#1da851] bg-[#25d366] py-3 font-semibold text-white active:bg-[#1da851]">
          <ChatIcon className="h-5 w-5" /> {t.sendByWhatsApp}
        </a>
      )}
      {problem && <p role="alert" className="text-sm font-medium text-red-600">{String(t[problem])}</p>}
      <div className="grid grid-cols-2 gap-2">
        {smsHref && (
          <a href={smsHref} onClick={sent} className={half}>
            <ChatIcon className="h-5 w-5 shrink-0" /> {t.sendByText}
          </a>
        )}
        {mailHref && (
          <a href={mailHref} onClick={sent} className={`${half} ${smsHref ? "" : "col-span-2"}`}>
            <MailIcon className="h-5 w-5 shrink-0" /> {t.sendByEmail}
          </a>
        )}
      </div>
      {!smsHref && <p className="text-sm text-gray-600">{t.noPhoneForText}</p>}
      {/* When Cuadrix couldn't send it, the owner's own WhatsApp is right there. */}
      <Fold title={t.shareMore} open={Boolean(problem)} testId="share-more">
        <div className="mt-2 space-y-2">
          {cuadrix && (
            <a href={whatsappHref} target="_blank" rel="noreferrer" onClick={sent} className={row}>
              <ChatIcon className="h-5 w-5" /> {t.sendByOwnWhatsApp}
            </a>
          )}
          <button type="button" onClick={copy} className={`${row} w-full`}>
            <LinkIcon className="h-5 w-5" /> {copied ? t.linkCopied : t.copyLink}
          </button>
          <a href={`${url}?vista=1`} className={row}>
            <EyeIcon className="h-5 w-5" /> {t.seeAsCustomer}
          </a>
        </div>
      </Fold>
    </div>
  );
}

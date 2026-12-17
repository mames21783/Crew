"use client";

import { useTransition } from "react";
import { ChatIcon } from "@/components/Icons";
import { markFollowedUp } from "./actions";

/** "Escribir" opens the owner's own WhatsApp with a friendly nudge; either button hides the item for a few days. */
export function FollowupActions({ kind, id, whatsappHref, labels }: {
  kind: "estimate" | "invoice";
  id: string;
  whatsappHref: string | null;
  labels: { message: string; done: string; noPhone: string };
}) {
  const [pending, start] = useTransition();
  const mark = () => start(() => markFollowedUp(kind, id));
  return (
    <div className="mt-2.5 flex gap-2">
      {whatsappHref ? (
        <a href={whatsappHref} target="_blank" rel="noreferrer" onClick={mark}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#25d366] py-2 text-sm font-bold text-white active:bg-[#1da851]">
          <ChatIcon className="h-4 w-4" /> {labels.message}
        </a>
      ) : (
        <span className="flex flex-1 items-center justify-center rounded-xl bg-gray-100 py-2 text-sm font-semibold text-gray-400">
          {labels.noPhone}
        </span>
      )}
      <button type="button" onClick={mark} disabled={pending}
        className="rounded-xl border border-line px-4 py-2 text-sm font-semibold text-muted active:bg-gray-50 disabled:opacity-50">
        {labels.done}
      </button>
    </div>
  );
}

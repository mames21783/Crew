"use client";

import { useActionState, useEffect, useRef } from "react";
import type { Dict } from "@/lib/dictionary";
import { sendChatMessage, type ChatProblem, type ChatState } from "../actions";

const errorKey: Record<ChatProblem, keyof Dict> = {
  nophone: "chatErrNophone", translate: "chatErrTranslate", window: "chatErrTemplate", template: "chatErrTemplate",
  number: "chatErrNumber", config: "chatErrConfig", other: "chatErrOther", demoLimit: "chatErrDemoLimit",
};

export function Composer({ customerId, hint, t }: { customerId: string; hint: string; t: Dict }) {
  const [state, action, pending] = useActionState<ChatState, FormData>(sendChatMessage, { problem: null, sentAt: 0 });
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.sentAt) {
      form.current?.reset();
      window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
    }
  }, [state.sentAt]);

  return (
    <form ref={form} action={action}
      className="fixed inset-x-0 bottom-[calc(3.9rem+env(safe-area-inset-bottom))] z-10 mx-auto max-w-md border-t border-line bg-white px-3 pt-2 pb-2 lg:sticky lg:bottom-0 lg:mt-4 lg:max-w-none lg:rounded-t-2xl lg:border-x lg:px-4 lg:pt-3 lg:pb-4">
      <input type="hidden" name="$customer" value={customerId} />
      {state.problem && <p role="alert" className="mb-1.5 text-sm font-medium text-red-600">{String(t[errorKey[state.problem]])}</p>}
      <div className="flex items-end gap-2">
        <textarea name="text" rows={1} required maxLength={1500} placeholder={t.chatPlaceholder} aria-label={t.chatPlaceholder}
          className="field-input max-h-32 min-h-11 flex-1 resize-none py-2.5"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(pointer: fine)").matches) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }} />
        <button disabled={pending} aria-label={t.chatSend}
          className="h-11 shrink-0 rounded-full bg-[#25d366] px-4 font-bold text-white active:bg-[#1da851] disabled:opacity-60">
          {pending ? "…" : t.chatSend}
        </button>
      </div>
      <p className="mt-1 text-xs text-muted">{pending ? t.chatSending : hint}</p>
    </form>
  );
}

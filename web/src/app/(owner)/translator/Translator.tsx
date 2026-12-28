"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Dict, Lang } from "@/lib/dictionary";
import type { ConversationSummary } from "@/lib/conversation";
import { draftHref, draftStore, estimateFromTalk, homeConversationKey, visitNotes } from "@/lib/estimate-drafts";
import { Conversation } from "../estimates/Conversation";

/** No customer is chosen here: whoever isn't the owner speaks the other language. */
export function Translator({ t, lang, businessId, serverVoice }: { t: Dict; lang: Lang; businessId: string; serverVoice: boolean }) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const startEstimate = (s: ConversationSummary) => {
    const draft = estimateFromTalk(draftStore(), businessId, s.job, visitNotes(s, t.convAsked));
    setFailed(!draft);
    if (draft) router.push(`${draftHref(draft)}&translator=1`);
  };
  return (
    <>
      <Conversation t={t} lang={lang} serverVoice={serverVoice} customerLang={lang === "es" ? "en" : "es"}
        store={homeConversationKey(businessId)} keep alone onUse={startEstimate} />
      {failed && <p role="alert" className="mt-3 text-sm font-medium text-red-600">{t.convNotKept}</p>}
    </>
  );
}

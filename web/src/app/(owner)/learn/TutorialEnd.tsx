"use client";

import { useEffect } from "react";
import Link from "next/link";
import type { Dict, Lang } from "@/lib/dictionary";
import { useSayAll } from "@/components/useSayAll";

/** The end of the tutorial, said out loud: well done, and what else is good to know. */
export function TutorialEnd({ t, lang, serverVoice, left }: { t: Dict; lang: Lang; serverVoice: boolean; /** Some chapters were skipped. */ left: boolean }) {
  const { sayAll, hush } = useSayAll(lang, serverVoice);
  const title = t.tutDone, sub = left ? t.tutDoneLeft : t.tutDoneSub, computer = t.tutComputer;
  useEffect(() => {
    sayAll([title, sub, computer]);
    return hush;
  }, [title, sub, computer, sayAll, hush]);
  return (
    <section role="status" data-testid="tutorial-end" className="card mx-4 mb-5 border-brand bg-brand-light text-center">
      <h2 className="text-xl font-bold text-brand-dark">🎉 {title}</h2>
      <p className="mt-1">{sub}</p>
      <ul className="mt-3 space-y-2 text-left text-[15px]">
        <li className="flex gap-3 rounded-xl bg-white p-3"><span aria-hidden="true">💻</span> <span>{computer}</span></li>
        <li><Link href="/money" className="flex gap-3 rounded-xl bg-white p-3 active:bg-gray-50"><span aria-hidden="true">💳</span> <span className="flex-1">{t.tutCards}</span> <span aria-hidden="true">›</span></Link></li>
      </ul>
      <Link href="/home" className="btn-primary mt-3">{t.firstDoneHome}</Link>
    </section>
  );
}

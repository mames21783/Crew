"use client";

import { useState } from "react";
import Link from "next/link";
import type { Dict, Lang } from "@/lib/dictionary";
import { unlockAloud } from "@/lib/aloud";
import { useSayAll } from "@/components/useSayAll";

/** One step at a time: the picture, what to tap, and Next. Once Listen is on, each step says itself. */
export function LessonPlayer({ t, lang, serverVoice, steps, go }: {
  t: Dict;
  lang: Lang;
  serverVoice: boolean;
  steps: { pic: string; text: string }[];
  /** The real screen where they do it. */
  go: string;
}) {
  const [at, setAt] = useState(0);
  const [aloud, setAloud] = useState(false);
  const { sayAll, hush } = useSayAll(lang, serverVoice);
  const step = steps[at];
  const last = at === steps.length - 1;

  const move = (to: number) => {
    setAt(to);
    window.scrollTo(0, 0);
    if (aloud) sayAll([steps[to].text]);
  };
  const listen = () => {
    if (aloud) hush();
    else {
      // iPhones only talk by themselves after they've talked once from a tap.
      unlockAloud(serverVoice);
      sayAll([step.text]);
    }
    setAloud(!aloud);
  };

  return (
    <div className="mx-auto max-w-md px-4" data-testid="lesson">
      <div className="mb-3 flex items-center gap-3">
        <div className="flex flex-1 gap-1.5" role="img" aria-label={t.learnStep.replace("{n}", String(at + 1)).replace("{of}", String(steps.length))}>
          {steps.map((s, i) => <span key={s.pic} className={`h-2 flex-1 rounded-full ${i <= at ? "bg-brand" : "bg-line"}`} />)}
        </div>
        <button type="button" onClick={listen} aria-pressed={aloud} data-testid="lesson-listen"
          className={`flex min-h-11 items-center gap-2 rounded-xl border-2 px-3.5 text-[15px] font-bold ${aloud ? "border-red-300 bg-red-50 text-red-700" : "border-brand bg-brand-light text-brand-dark"}`}>
          <span aria-hidden="true">{aloud ? "■" : "🔊"}</span> {aloud ? t.listenStop : t.listen}
        </button>
      </div>
      <p className="mb-3 min-h-14 text-[19px] leading-snug font-bold" aria-live="polite">{at + 1}. {step.text}</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- small, already the right size */}
      <img key={step.pic} src={step.pic} alt="" width={780} height={760} className="h-auto w-full rounded-2xl border border-line bg-white shadow-sm" />
      {!last && (
        // eslint-disable-next-line @next/next/no-img-element -- loads the next picture ahead of time
        <img src={steps[at + 1].pic} alt="" className="hidden" />
      )}
      <div className="mt-4 flex gap-2.5">
        {at > 0 && <button type="button" onClick={() => move(at - 1)} className="btn-secondary w-auto px-5">{t.back}</button>}
        {last
          ? <Link href={go} data-testid="lesson-do" className="btn-primary flex-1 py-4 text-lg">{t.learnDo}</Link>
          : <button type="button" onClick={() => move(at + 1)} data-testid="lesson-next" className="btn-primary flex-1 py-4 text-lg">{t.learnNext}</button>}
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnswerText } from "@/components/AnswerText";
import { prepareAloud, speakAloud } from "@/lib/aloud";
import type { Dict, Lang } from "@/lib/dictionary";
import { sentences } from "@/lib/sentences";
import { spokenSteps } from "@/lib/steps";

// Lupe, Cuadrix's automatic helper, answering inside the Help sheet: the answer on
// screen and out loud, and always a way to a person.

/** `asks`: Lupe needs to know one more thing about a problem before a person looks at it. */
export type LupeSays = { answer: string; href: string | null; lang: Lang; asks?: boolean };

/** Asks Lupe. Null when a person has to see it (also when anything fails); `bug` when something seems broken. */
export async function askLupe(v: { talk: string; question: string; lang: Lang; photo: boolean }): Promise<LupeSays | { person: true; bug: boolean }> {
  try {
    const res = await fetch("/api/help/answer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...v, path: window.location.pathname }),
      signal: AbortSignal.timeout(50_000),
    });
    const data = (await res.json()) as { outcome?: string; answer?: string; href?: string | null; lang?: Lang; bug?: boolean };
    if (data.outcome === "answer" && data.answer) return { answer: data.answer, href: data.href ?? null, lang: data.lang ?? v.lang };
    if (data.outcome === "ask" && data.answer) return { answer: data.answer, href: null, lang: data.lang ?? v.lang, asks: true };
    return { person: true, bug: data.bug === true };
  } catch {
    return { person: true, bug: false };
  }
}

/** Says a text out loud in Lupe's voice: the first sentence starts while the rest is still being made. */
export function useSpoken(text: string, lang: Lang, natural: boolean) {
  const [speaking, setSpeaking] = useState(true);
  const cut = useRef<(() => void) | null>(null);
  const run = useRef(0);

  const stop = () => {
    run.current++;
    cut.current?.();
    cut.current = null;
    setSpeaking(false);
  };
  const say = () => {
    cut.current?.();
    const mine = ++run.current;
    const [first, ...rest] = sentences(text);
    const parts = [first, rest.join(" ")].filter(Boolean);
    if (natural && parts[1]) void prepareAloud(parts[1], lang, true);
    const next = (i: number) => {
      if (mine !== run.current) return;
      if (i >= parts.length) {
        setSpeaking(false);
        return;
      }
      cut.current = speakAloud(parts[i], lang, natural, () => next(i + 1), true);
    };
    setSpeaking(true);
    next(0);
  };

  useEffect(() => {
    const timer = setTimeout(say, 0);
    const turns = run;
    return () => {
      clearTimeout(timer);
      turns.current++;
      cut.current?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  return { speaking, say, stop };
}

/** Lupe's face: a drawing (public/lupe.svg), never a photo, because Lupe isn't a person. */
export function LupeBadge({ big = false }: { big?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/lupe.svg" alt="" className={`${big ? "h-16 w-16" : "h-11 w-11"} shrink-0 rounded-full`} />;
}

export function LupeAnswer({ t, says, natural, onSolved, onAgain, onPerson, onEnough, onLeave }: {
  t: Dict; says: LupeSays; natural: boolean;
  onSolved: () => void; onAgain: () => void; onPerson: () => void;
  /** They can't or won't say more about a problem. */
  onEnough: () => void; onLeave: () => void;
}) {
  const { speaking, say, stop } = useSpoken(spokenSteps(says.answer, says.lang), says.lang, natural);
  return (
    <div className="space-y-2.5" data-testid="lupe-answer">
      <div className="card space-y-3">
        <div className="flex items-center gap-2.5">
          <LupeBadge />
          <span className="flex-1">
            <span className="block text-[15px] font-extrabold">Lupe</span>
            <span className="block text-xs text-muted">{t.lupeAutomatic}</span>
          </span>
          <button type="button" onClick={speaking ? stop : say} data-testid="lupe-voice"
            className="shrink-0 rounded-full bg-page px-3 py-1.5 text-[13px] font-bold">
            {speaking ? `⏹ ${t.problemStop}` : `🔊 ${t.lupeHear}`}
          </button>
        </div>
        <div role="status" lang={says.lang} className="text-[17px] leading-relaxed"><AnswerText text={says.answer} /></div>
        {says.href && (
          <Link href={says.href} onClick={onLeave} data-testid="lupe-go" className="btn-secondary">{t.lupeGo} ›</Link>
        )}
      </div>
      {says.asks ? (
        <>
          <button type="button" onClick={onAgain} data-testid="lupe-reply" className="btn-primary">{t.lupeReply}</button>
          <button type="button" onClick={onEnough} data-testid="lupe-enough" className="btn-secondary">{t.lupeEnough}</button>
        </>
      ) : (
      <>
      <button type="button" onClick={onSolved} data-testid="lupe-solved" className="btn-primary">👍 {t.lupeSolved}</button>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" onClick={onAgain} data-testid="lupe-again" className="btn-secondary">{t.lupeAgain}</button>
        <button type="button" onClick={onPerson} data-testid="lupe-person" className="btn-secondary">{t.helpPerson}</button>
      </div>
      </>
      )}
    </div>
  );
}

/** Lupe couldn't answer: it already went to a person. Said out loud too. */
export function LupePassedOn({ t, lang, natural, bug }: { t: Dict; lang: Lang; natural: boolean; bug: boolean }) {
  const text = bug ? t.lupeSentBug : t.lupeSentPerson;
  useSpoken(text, lang, natural);
  return (
    <div role="status" data-testid="problem-sent" className="flex items-start gap-3 rounded-2xl bg-brand-light p-4">
      <LupeBadge />
      <p className="flex-1 text-[16px] font-semibold text-brand-dark">{text}</p>
    </div>
  );
}

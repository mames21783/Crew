"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import type { Lang } from "@/lib/dictionary";
import { AutoRefresh } from "@/components/AutoRefresh";
import { useSayAll } from "@/components/useSayAll";

export type SentStage = "done" | "waiting" | "failed";

/**
 * What became of the estimate that just went out. In the tutorial it is also the way on, said out loud:
 * open it as the customer, and sign it.
 */
export function FirstStepsDone({ stage, title, sub, to, open, see, fix, home, list, watch = false, speak = false, lang, serverVoice }: {
  stage: SentStage;
  title: string;
  sub: string;
  /** The number it went to. */
  to?: string;
  /** Opens the chat it arrived in. */
  open?: { href: string; label: string };
  /** Looks at it as the customer, right here. */
  see?: { href: string; label: string };
  fix?: { href: string; label: string };
  home?: string;
  /** The tutorial's list of steps, to leave this one for later. */
  list?: string;
  /** Keep looking: for WhatsApp's answer, or for the signature. */
  watch?: boolean;
  speak?: boolean;
  lang: Lang;
  serverVoice: boolean;
}) {
  const card = useRef<HTMLElement>(null);
  const { sayAll, hush } = useSayAll(lang, serverVoice);
  // It shows up while the owner is down at the send buttons, or away in WhatsApp.
  useEffect(() => { card.current?.scrollIntoView({ block: "center" }); }, [stage]);
  useEffect(() => {
    if (!speak) return;
    sayAll([title, sub]);
    return hush;
  }, [speak, title, sub, sayAll, hush]);
  const bad = stage === "failed";
  return (
    <section ref={card} role={bad ? "alert" : "status"} data-testid={stage === "done" ? "first-steps-done" : `delivery-${stage}`}
      className={`card mx-4 mb-3 text-center ${bad ? "border-red-300 bg-red-50" : "border-brand bg-brand-light"}`}>
      {watch && <AutoRefresh seconds={3} />}
      <h2 className={`text-lg font-bold ${bad ? "text-red-700" : "text-brand-dark"}`}>{stage === "done" ? "👀" : bad ? "⚠️" : "📲"} {title}</h2>
      {to && <p className="mt-1 text-lg font-bold tabular-nums">{to}</p>}
      <p className="mt-1 text-sm">{sub}</p>
      {open && <a href={open.href} target="_blank" rel="noreferrer" className="btn-primary mt-3">{open.label}</a>}
      {see && <Link href={see.href} className={`${open ? "btn-secondary" : "btn-primary"} mt-3`}>{see.label}</Link>}
      {fix && <Link href={fix.href} className={`${bad ? "btn-primary" : "btn-secondary"} mt-3`}>{fix.label}</Link>}
      {list && <Link href="/learn" data-testid="guide-list" className="mt-2 block min-h-11 content-center text-sm font-semibold text-brand">☰ {list}</Link>}
      {home && <Link href="/home" className={"btn-secondary mt-3"}>{home}</Link>}
    </section>
  );
}

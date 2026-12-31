"use client";

import { useEffect, useRef, useState } from "react";
import { GUIDE } from "@/config/guide";
import type { Dict, Lang } from "@/lib/dictionary";
import { CHAPTER_OF, guidePhase, type GuideKind, type GuidePhase, type GuideScreen } from "@/lib/guide";
import { lessonText } from "@/lib/lessons";
import { unlockAloud } from "@/lib/aloud";
import { micAllowed } from "@/lib/device-voice";
import Link from "next/link";
import { skipChapter } from "@/app/(owner)/learn/actions";
import { CHAPTERS } from "@/lib/tutorial";
import { listeningMode } from "./useDictation";
import { useSayAll } from "./useSayAll";

const at = (name: string) => document.querySelector<HTMLElement>(`[data-guide="${name}"]`);
const has = (id: string) => Boolean((document.getElementById(id) as HTMLInputElement | null)?.value.trim());
const pressed = (e: Element | null) => e?.getAttribute("aria-pressed") === "true";
const off = (e: Element | null) => Boolean((e as HTMLButtonElement | null)?.disabled);
const lineBoxes = () => [...document.querySelectorAll<HTMLTextAreaElement>('textarea[id^="d-"]')].filter((d) => d.value.trim());
const priceless = () => lineBoxes().map((d) => document.getElementById(d.id.replace("d-", "p-")) as HTMLInputElement | null).find((p) => p && !p.value.trim()) ?? null;

function look(serverVoice: boolean): GuideScreen {
  const talk = at("talk"), build = at("build"), answer = at("answer");
  return {
    canTalk: Boolean(listeningMode(serverVoice)),
    talkShown: Boolean(talk),
    listening: pressed(talk) || pressed(answer),
    busy: off(at("save")) || (off(talk) && !pressed(answer)) || (has("ai-text") && off(build) && !pressed(answer)),
    name: has("name"),
    customer: has("customer_id"),
    job: has("ai-text"),
    question: Boolean(document.querySelector('[data-testid="ai-question"]')),
    lines: lineBoxes().length > 0,
    noPrice: Boolean(priceless()),
    crewName: has("crew-name"),
    jobTitle: has("title"),
    jobDay: has("day"),
  };
}

function target(phase: GuidePhase): HTMLElement | null {
  switch (phase) {
    case "customerTalk": case "jobTalk": return at("talk");
    case "listening": return pressed(at("answer")) ? at("answer") : at("talk");
    case "customerType": return document.getElementById("name");
    case "pickCustomer": return document.getElementById("customer_id");
    case "jobType": return document.getElementById("ai-text");
    case "build": return at("build");
    case "question": return at("answer");
    case "price": return priceless();
    case "customerSave": case "estimateSave": case "business": case "crewAdd": case "jobSave": return at("save");
    case "send": case "bill": case "pay": return at(phase);
    case "invoiceSee": return at("see");
    case "crewName": return document.getElementById("crew-name");
    case "jobTitle": return document.getElementById("title");
    case "jobDay": return document.getElementById("day");
    default: return null;
  }
}

/** The owner is typing: nothing moves or covers the screen until they leave the box. */
const typing = () => {
  const a = document.activeElement;
  return Boolean(a?.matches('textarea:not([readonly]):not(#ai-text), input:not([type="radio"]):not([type="checkbox"])'));
};

const RING = 5;

/** Inside a form: tells the save that the pointers are on, so it goes straight to the next step. */
export const GuideMark = () => <input type="hidden" name="$guia" defaultValue="1" />;

/**
 * The hands-on first steps: on the real screen, one short pointer at a time, also said out loud, with
 * the thing to tap circled. It only looks and points; the owner does everything themselves.
 */
export function Guide({ kind, t, lang, serverVoice }: { kind: GuideKind; t: Dict; lang: Lang; serverVoice: boolean }) {
  const [phase, setPhase] = useState<GuidePhase | null>(null);
  const [away, setAway] = useState(false);
  const chapter = CHAPTER_OF[kind];
  const panel = useRef<HTMLElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const { sayAll, hush } = useSayAll(lang, serverVoice);

  // Follows the screen: what the owner has done so far, and where the thing to tap is now.
  useEffect(() => {
    let frame = 0;
    let shown: GuidePhase | null = null;
    let drawn = "";
    const follow = () => {
      frame = requestAnimationFrame(follow);
      const busyTyping = typing();
      const now = busyTyping && shown ? shown : guidePhase(kind, look(serverVoice)) ?? shown;
      if (!now) return; // still loading
      if (now !== shown) {
        shown = now;
        setPhase(now);
      }
      const top = document.querySelector<HTMLElement>("[data-topbar]")?.offsetHeight ?? 0;
      if (panel.current) panel.current.style.top = `${top}px`;
      // A refused save has its own helper, which points at what is missing.
      const el = busyTyping || document.querySelector("[data-missing]") ? null : target(now);
      const box = el?.getBoundingClientRect();
      const ceiling = panel.current?.getBoundingClientRect().bottom ?? 0;
      const floor = innerHeight - (document.querySelector<HTMLElement>("[data-tabbar]")?.offsetHeight ?? 0);
      const inView = Boolean(box && box.height && box.top >= ceiling && box.bottom <= floor);
      setAway(Boolean(box) && !inView);
      if (!ring.current) return;
      const css = box && inView
        ? `display:block;left:${box.left - RING}px;top:${box.top - RING}px;width:${box.width + RING * 2}px;height:${box.height + RING * 2}px`
        : "display:none";
      if (css !== drawn) ring.current.style.cssText = drawn = css;
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [kind, serverVoice]);

  const bring = (p: GuidePhase) => target(p)?.scrollIntoView({ behavior: "smooth", block: "center" });

  // A new pointer: say it, and bring what to tap onto the screen. Not for Save: they check it on the way down.
  const text = phase && lessonText(GUIDE[phase][lang], t);
  useEffect(() => {
    if (!phase || !text) return;
    if (!GUIDE[phase].quiet) sayAll([text]);
    if (!["customerSave", "estimateSave", "business", "listening", "wait"].includes(phase)) bring(phase);
    return hush;
  }, [phase, text, sayAll, hush]);

  // Any tap on the screen cuts the voice: an open microphone would hear it.
  useEffect(() => {
    const tapped = (e: MouseEvent) => {
      if (panel.current?.contains(e.target as Node)) return;
      hush();
      micAllowed();
      // Building, saving and sending bring the next pointer, which can only talk if this tap made a sound.
      if ((e.target as Element | null)?.closest('[data-guide="save"], [data-guide="build"], [data-guide="send"], [data-guide="bill"], [data-guide="pay"], [data-guide="see"]')) unlockAloud(serverVoice);
    };
    window.addEventListener("click", tapped, true);
    return () => window.removeEventListener("click", tapped, true);
  }, [hush, serverVoice]);

  if (!phase || !text) return null;
  return (
    <>
      <section ref={panel} data-testid="guide" data-phase={phase} aria-label={t.tutTitle} className="sticky top-0 z-[15] bg-brand-dark px-4 pt-2 pb-3 text-white shadow-md lg:rounded-2xl">
        <div className="flex items-center gap-1 text-[13px] font-semibold">
          <Link href="/learn" data-testid="guide-list" onClick={hush} className="-ml-3 min-h-11 content-center rounded-xl px-3 font-bold active:bg-white/10">☰ {t.tutSteps}</Link>
          <span className="flex-1 text-center opacity-90">{t.tutOf.replace("{n}", String(CHAPTERS.indexOf(chapter) + 1)).replace("{of}", String(CHAPTERS.length))}</span>
          <button type="button" data-testid="guide-listen" disabled={phase === "listening" || phase === "wait"} onClick={() => {
            hush();
            unlockAloud(serverVoice);
            sayAll([text]);
          }} className="min-h-11 rounded-xl px-3 font-bold active:bg-white/10 disabled:opacity-40">🔊 {t.listen}</button>
          <form action={skipChapter} onSubmit={() => {
            hush();
            // The next chapter can only talk if this tap made a sound.
            unlockAloud(serverVoice);
          }}>
            <input type="hidden" name="chapter" value={chapter} />
            <button data-testid="guide-skip" className="-mr-3 min-h-11 rounded-xl px-3 font-bold active:bg-white/10">{t.aiSkip}</button>
          </form>
        </div>
        <p className="text-[18px] leading-snug font-bold" aria-live="polite">{text}</p>
        {away && phase !== "wait" && (
          <button type="button" data-testid="guide-show" onClick={() => bring(phase)}
            className="mt-2 min-h-11 w-full rounded-xl bg-white px-3 text-[15px] font-bold text-brand-dark active:bg-brand-light">↓ {t.guideShow}</button>
        )}
      </section>
      <div ref={ring} aria-hidden="true" data-testid="guide-ring"
        className="pointer-events-none fixed z-10 hidden rounded-[18px] border-[5px] border-accent shadow-[0_0_0_2000px_rgba(23,33,29,.28)]" />
    </>
  );
}

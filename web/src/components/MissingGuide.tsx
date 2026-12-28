"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { Dict, Lang } from "@/lib/dictionary";
import { unlockAloud } from "@/lib/aloud";
import type { VoiceAnswer } from "./VoiceCommand";
import { useDictation } from "./useDictation";
import { useSayAll } from "./useSayAll";

export type MissingItem = {
  /** The id of the box on the screen. */
  id: string;
  /** What to do, in plain words: shown and said out loud. */
  text: string;
  /** It can be answered by talking. */
  talk: boolean;
};

/**
 * After a save that can't go through: names what's missing, takes the owner to it, highlights it,
 * and goes on to the next one by itself until everything is in. Then Save is right there.
 */
export function MissingGuide({ t, lang, serverVoice, items, run, pending, onWords }: {
  t: Dict;
  lang: Lang;
  /** Undefined on screens without a voice: it stays quiet and has no Talk button. */
  serverVoice?: boolean;
  /** What's still missing, in screen order. It gets shorter as the owner fills things in. */
  items: MissingItem[];
  /** Goes up each time a save is refused; 0 before that. */
  run: number;
  pending?: boolean;
  onWords?: (text: string, item: MissingItem) => Promise<VoiceAnswer>;
}) {
  const voice = serverVoice !== undefined;
  const { sayAll, hush } = useSayAll(lang, Boolean(serverVoice));
  const [at, setAt] = useState("");
  const [closedRun, setClosedRun] = useState(0);
  const [answer, setAnswer] = useState<VoiceAnswer | null>(null);
  const [thinking, startTransition] = useTransition();
  const open = run > 0 && closedRun !== run;
  const current = items.find((i) => i.id === at) ?? null;

  const latest = useRef(items);
  useEffect(() => {
    latest.current = items;
  });

  /** Shows one: scrolls to it and says it, after anything there is to say first. */
  const show = (item: MissingItem | undefined, first: string[] = []) => {
    setAt(item?.id ?? "");
    if (voice) sayAll([...first, item?.text ?? t.missAllSet]);
    const box = item && document.getElementById(item.id);
    if (!box) return;
    // It may be in a part of the page that's folded away.
    for (let fold = box.closest("details"); fold; fold = fold.parentElement?.closest("details") ?? null) fold.open = true;
    box.scrollIntoView({ behavior: "smooth", block: "center" });
    // On a phone the keyboard would cover this card, so the owner opens it by tapping the box.
    if (window.matchMedia("(pointer: fine)").matches) box.focus({ preventScroll: true });
  };
  const next = () => {
    const list = latest.current;
    setAnswer(null);
    show(list[(list.findIndex((i) => i.id === at) + 1) % (list.length || 1)]);
  };

  // A save was just refused: start with the first one.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- follows a tap on Save, not a render
    setClosedRun(0);
    if (!run) return;
    setAnswer(null);
    show(latest.current[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);

  // What was said is in the boxes by now: go on, or ask the same again.
  useEffect(() => {
    if (!answer) return;
    const list = latest.current;
    const still = list.find((i) => i.id === at);
    if (answer.ok) show(still ?? list[0], answer.said);
    else sayAll(answer.said);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answer]);

  // Filled in by hand: once the owner leaves the box, the next one comes by itself.
  const goOn = useRef(next);
  useEffect(() => {
    goOn.current = next;
  });
  useEffect(() => {
    const box = open && at ? document.getElementById(at) : null;
    if (!box) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const left = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (latest.current.some((i) => i.id === at)) return;
        // Already in another box: don't pull them away from it.
        const busy = document.activeElement;
        if (busy && busy !== box && busy.matches("input, textarea, select")) return;
        goOn.current();
      }, 300);
    };
    box.addEventListener("blur", left);
    if (box.tagName === "SELECT") box.addEventListener("change", left);
    return () => {
      clearTimeout(timer);
      box.removeEventListener("blur", left);
      box.removeEventListener("change", left);
    };
  }, [open, at]);

  // The highlight (globals.css): every box still missing, and stronger on this one.
  const ids = items.map((i) => i.id).join(" ");
  useEffect(() => {
    const boxes = ids.split(" ").flatMap((id) => (id && document.getElementById(id)) || []);
    boxes.forEach((b) => b.setAttribute("data-missing", b.id === at ? "now" : "yes"));
    return () => boxes.forEach((b) => b.removeAttribute("data-missing"));
  }, [ids, at]);

  const words = useRef("");
  const asked = useRef<MissingItem | null>(null);
  const { mode, listening, transcribing, interim, toggle } = useDictation({
    t, serverVoice: Boolean(serverVoice), speechLang: lang,
    onText: (more) => { words.current = `${words.current} ${more}`.trim(); },
    onEnd: () => {
      const text = words.current;
      const item = asked.current;
      if (!text || !item || !onWords) return setAnswer({ ok: false, said: [t.voiceNothing] });
      startTransition(async () => {
        const a = await onWords(text, item).catch(() => ({ ok: false, said: [t.aiErrBusy] }));
        startTransition(() => setAnswer(a));
      });
    },
    onError: (m) => setAnswer({ ok: false, said: [m] }),
  });
  const talk = () => {
    if (!listening) {
      hush();
      words.current = "";
      asked.current = current;
      setAnswer(null);
    }
    toggle();
    // iPhones only talk by themselves after they've talked once from a tap. The tap that ends the
    // recording does it: making a sound while the microphone opens can leave it deaf.
    if (listening) unlockAloud(Boolean(serverVoice));
  };

  if (!open) return null;
  const busy = transcribing || thinking;
  const canTalk = voice && mode && onWords && (listening || busy || current?.talk);
  return (
    <>
      {/* Room to scroll the last boxes above the card. */}
      <div aria-hidden="true" className="h-52" />
      <section data-testid="missing-guide" aria-label={t.missLabel}
        className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-md space-y-2.5 rounded-2xl border-2 border-amber-400 bg-white p-3.5 shadow-lg lg:bottom-4 lg:left-60">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1" aria-live="polite">
            {items.length > 0 && (
              <p className="text-xs font-bold text-amber-800">{items.length === 1 ? t.missOne : t.missMany.replace("{n}", String(items.length))}</p>
            )}
            {answer && <p className={`text-sm ${answer.ok ? "text-brand-dark" : "text-amber-900"}`}>{answer.ok ? "✓ " : ""}{answer.said.join(" ")}</p>}
            <p className="line-clamp-3 text-[17px] leading-snug font-bold">{current?.text ?? (items.length ? items[0].text : `✓ ${t.missAllSet}`)}</p>
            {listening && <p className="line-clamp-2 text-sm font-semibold text-brand-dark">● {interim || t.aiListening}</p>}
          </div>
          <button type="button" aria-label={t.missClose} onClick={() => { hush(); setClosedRun(run); }}
            className="-mt-1.5 -mr-1.5 flex h-11 w-11 shrink-0 items-center justify-center text-xl text-gray-500">✕</button>
        </div>
        {items.length === 0 ? (
          <button className="btn-primary" disabled={pending}>{pending ? t.saving : t.save}</button>
        ) : (
          <div className="flex gap-2">
            {canTalk && (
              <button type="button" onClick={talk} disabled={busy} aria-pressed={listening}
                className={`flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[14px] border-2 px-3 font-bold disabled:opacity-60 ${listening ? "border-red-300 bg-red-50 text-red-700" : "border-brand bg-brand text-white active:bg-brand-dark"}`}>
                <span aria-hidden="true">{busy ? "⏳" : listening ? "■" : "🎙️"}</span>
                {busy ? t.voiceThinking : listening ? t.voiceDone : t.aiTalk}
              </button>
            )}
            {!listening && !busy && (
              <button type="button" onClick={next} className="btn-secondary min-h-12 flex-1 py-2">
                {items.length === 1 && current ? t.missShow : t.missNext}
              </button>
            )}
          </div>
        )}
      </section>
    </>
  );
}

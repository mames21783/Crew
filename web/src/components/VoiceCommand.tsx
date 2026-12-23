"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { Dict, Lang } from "@/lib/dictionary";
import { speakAloud, unlockAloud } from "@/lib/aloud";
import { canSpeak, micAllowed, playOutLoud } from "@/lib/device-voice";
import { useDictation } from "./useDictation";

/** What the app understood: said out loud and shown, one sentence each. */
export type VoiceAnswer = { ok: boolean; said: string[] };

/**
 * One big button: tap, say it, tap again. The app does it, says back what it
 * understood, and the owner corrects it the same way. Nothing here saves anything.
 */
export function VoiceCommand({ t, lang, serverVoice, title, help, onWords, onUndo, testId }: {
  t: Dict;
  lang: Lang;
  serverVoice: boolean;
  title: string;
  help: string;
  onWords: (text: string) => Promise<VoiceAnswer>;
  /** Shown as "Undo" after a change; null when there's nothing to take back. */
  onUndo?: (() => void) | null;
  testId: string;
}) {
  const [speechLang, setSpeechLang] = useState<Lang>(lang);
  const [answer, setAnswer] = useState<VoiceAnswer | null>(null);
  const [heard, setHeard] = useState("");
  const [pending, startTransition] = useTransition();
  const words = useRef("");
  const cut = useRef<(() => void) | null>(null);

  const hush = () => {
    const c = cut.current;
    cut.current = null;
    c?.();
  };
  useEffect(() => () => {
    const c = cut.current;
    cut.current = null;
    c?.();
    micAllowed();
  }, []);

  const sayAll = (sentences: string[]) => {
    hush();
    if (!serverVoice && !canSpeak()) return;
    playOutLoud();
    let n = 0;
    const next = () => {
      if (n > 0 && !cut.current) return; // stopped
      if (n >= sentences.length) {
        cut.current = null;
        micAllowed();
        return;
      }
      const s = sentences[n++];
      cut.current = speakAloud(s, lang, serverVoice, next);
    };
    next();
  };
  const reply = (a: VoiceAnswer) => {
    setAnswer(a);
    sayAll(a.said);
  };

  const { mode, listening, transcribing, interim, toggle } = useDictation({
    t, serverVoice, speechLang,
    onText: (more) => { words.current = `${words.current} ${more}`.trim(); },
    onEnd: () => {
      const text = words.current;
      setHeard(text);
      if (!text) return reply({ ok: false, said: [t.voiceNothing] });
      startTransition(async () => {
        reply(await onWords(text).catch(() => ({ ok: false, said: [t.aiErrBusy] })));
      });
    },
    onError: (m) => reply({ ok: false, said: [m] }),
  });

  const tap = () => {
    if (!listening) {
      hush();
      words.current = "";
      setAnswer(null);
      setHeard("");
      // iPhones only talk by themselves after they've talked once from a tap.
      unlockAloud(serverVoice);
    }
    toggle();
  };

  if (!mode) return null;
  const busy = transcribing || pending;
  return (
    <section className="card space-y-3 border-brand/40 bg-brand-light/40" data-testid={testId}>
      <div>
        <h2 className="text-[17px] font-bold">🎙️ {title}</h2>
        <p className="text-sm text-gray-600">{help}</p>
      </div>
      {mode === "browser" && !listening && (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-gray-600">{t.aiSpeakIn}:</span>
          {(["es", "en"] as const).map((l) => (
            <button key={l} type="button" aria-pressed={speechLang === l} onClick={() => setSpeechLang(l)}
              className={`rounded-full px-3 py-1 font-semibold ${speechLang === l ? "bg-brand text-white" : "border border-line bg-white text-gray-700"}`}>
              {l === "es" ? "Español" : "English"}
            </button>
          ))}
        </div>
      )}
      <button type="button" onClick={tap} disabled={busy} aria-pressed={listening}
        className={`flex w-full items-center justify-center gap-3 rounded-2xl border-2 px-4 py-4 text-xl font-bold disabled:opacity-60 ${listening ? "border-red-300 bg-red-50 text-red-700" : "border-brand bg-white text-brand-dark active:bg-brand-light"}`}>
        <span className="text-3xl leading-none" aria-hidden="true">{busy ? "⏳" : listening ? "■" : "🎙️"}</span>
        {busy ? t.voiceThinking : listening ? t.voiceDone : t.aiTalk}
      </button>
      {listening && <p className="text-sm font-semibold text-brand-dark" aria-live="polite">● {interim || t.aiListening}</p>}
      {answer && (
        <div role={answer.ok ? "status" : "alert"} className={`space-y-1 rounded-xl p-3 text-[15px] font-medium ${answer.ok ? "bg-white text-gray-900" : "bg-amber-50 text-amber-900"}`}>
          {answer.said.map((s, i) => <p key={i}>{s}</p>)}
          {heard && <p className="text-xs font-normal text-gray-500">“{heard}”</p>}
          <div className="flex gap-2 pt-1">
            {(serverVoice || canSpeak()) && (
              <button type="button" onClick={() => {
                unlockAloud(serverVoice);
                sayAll(answer.said);
              }} className="min-h-11 rounded-xl border border-brand/40 bg-white px-3 text-sm font-bold text-brand-dark">
                🔁 {t.convSayAgain}
              </button>
            )}
            {onUndo && (
              <button type="button" onClick={() => {
                onUndo();
                reply({ ok: true, said: [t.voiceUndone] });
              }} className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-bold text-gray-700">
                ↩️ {t.voiceUndo}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

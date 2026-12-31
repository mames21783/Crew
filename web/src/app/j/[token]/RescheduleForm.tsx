"use client";

import { useActionState, useState } from "react";
import { useDictation } from "@/components/useDictation";
import { askToReschedule, type RescheduleState } from "./actions";

export type RescheduleWords = {
  title: string; how: string; day: string; note: string; notePh: string; talk: string; talking: string;
  send: string; sending: string; rescheduleNeeded: string; rescheduleDayPast: string; tryAgain: string; micBlocked: string;
};

/** "Need to Reschedule": pick a day, or say or type what works better. */
export function RescheduleForm({ token, today, lang, words: w }: { token: string; today: string; lang: "es" | "en"; words: RescheduleWords }) {
  const [state, action, pending] = useActionState<RescheduleState, FormData>(askToReschedule, {});
  const [day, setDay] = useState("");
  const [note, setNote] = useState("");
  const [micError, setMicError] = useState("");
  // The phone's own dictation: nobody is signed in here, so no recording is sent to us.
  const mic = useDictation({
    t: { aiMicBlocked: w.micBlocked, aiNoMic: w.micBlocked, voiceMicSilent: w.micBlocked, aiErrBusy: w.tryAgain, aiErrOff: w.tryAgain },
    serverVoice: false, speechLang: lang,
    onText: (text) => setNote((n) => [n.trim(), text.trim()].filter(Boolean).join(" ").slice(0, 500)),
    onError: setMicError,
  });
  return (
    <form action={action} className="card mt-3 space-y-4" data-testid="reschedule-form">
      <div>
        <h2 className="text-lg font-bold">📅 {w.title}</h2>
        <p className="mt-1 text-sm text-gray-600">{w.how}</p>
      </div>
      <input type="hidden" name="token" value={token} />
      <div>
        <label htmlFor="day" className="field-label">{w.day}</label>
        <input id="day" name="day" type="date" min={today} value={day} onChange={(e) => setDay(e.target.value)} className="field-input" />
      </div>
      <div>
        <label htmlFor="note" className="field-label">{w.note}</label>
        <textarea id="note" name="note" rows={3} maxLength={500} placeholder={w.notePh} autoComplete="off"
          value={mic.interim ? `${note} ${mic.interim}`.trim() : note} readOnly={mic.listening} onChange={(e) => setNote(e.target.value)} className="field-input" />
        {mic.mode && (
          <button type="button" onClick={() => { setMicError(""); mic.toggle(); }} aria-pressed={mic.listening}
            className={mic.listening ? "btn-primary mt-2" : "btn-secondary mt-2"}>🎤 {mic.listening ? w.talking : w.talk}</button>
        )}
        {micError && <p role="alert" className="mt-1 text-sm text-red-600">{micError}</p>}
      </div>
      {state.error && <p role="alert" className="text-sm font-medium text-red-600">{w[state.error]}</p>}
      <button className="btn-primary" disabled={pending || mic.listening}>{pending ? w.sending : w.send}</button>
    </form>
  );
}

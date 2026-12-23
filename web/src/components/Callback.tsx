"use client";

import { useEffect, useState } from "react";
import { CALL_TIMES, readCallback, type CallTime } from "@/lib/callback-rules";
import type { Dict } from "@/lib/dictionary";
import { formatPhone } from "@/lib/phone";

// "Call me back": owners say where and when, and a person at Cuadrix calls them.
// No time is ever promised.

export type CallAsk = { phone: string; time: CallTime };
export const NO_CALL: CallAsk = { phone: "", time: "any" };

/** The number, filled in when Cuadrix has it, and the time of day that suits them. */
export function CallbackFields({ t, value, onChange }: { t: Dict; value: CallAsk; onChange: (change: (v: CallAsk) => CallAsk) => void }) {
  useEffect(() => {
    let alive = true;
    fetch("/api/help/callback").then((r) => (r.ok ? r.json() : null)).then((d: { phone?: string } | null) => {
      // Never over what they already typed.
      if (alive && d?.phone) onChange((v) => (v.phone ? v : { ...v, phone: d.phone! }));
    }).catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const times: Record<CallTime, string> = { any: t.callbackAny, morning: t.callbackMorning, afternoon: t.callbackAfternoon, evening: t.callbackEvening };
  return (
    <div className="card space-y-3">
      <div>
        <label htmlFor="callback-phone" className="field-label">{t.callbackPhone}</label>
        <input id="callback-phone" data-testid="callback-phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={40} className="field-input"
          value={value.phone} onChange={(e) => { const phone = e.target.value; onChange((v) => ({ ...v, phone })); }} />
      </div>
      <fieldset>
        <legend className="field-label">{t.callbackWhen}</legend>
        <div className="grid grid-cols-2 gap-2">
          {CALL_TIMES.map((time) => (
            <button key={time} type="button" aria-pressed={value.time === time} onClick={() => onChange((v) => ({ ...v, time }))} data-testid={`callback-${time}`}
              className={`rounded-xl border px-3 py-2.5 text-[15px] font-semibold ${value.time === time ? "border-brand bg-brand-light text-brand-dark" : "border-line bg-white"}`}>
              {times[time]}
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

export const goodCall = (v: CallAsk) => readCallback(v.phone, v.time) !== null;

export function CallbackDone({ t, phone }: { t: Dict; phone: string }) {
  return (
    <p role="status" data-testid="callback-done" className="rounded-2xl bg-brand-light p-4 text-center text-[16px] font-semibold text-brand-dark">
      📞 {t.callbackDone.replace("{phone}", formatPhone(phone))}
    </p>
  );
}

/** After Lupe passed a request on: would they also like a call? */
export function CallbackOffer({ t, request }: { t: Dict; request: string }) {
  const [open, setOpen] = useState(false);
  const [call, setCall] = useState<CallAsk>(NO_CALL);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  if (state === "done") return <CallbackDone t={t} phone={call.phone} />;
  if (!open) return <button type="button" onClick={() => setOpen(true)} data-testid="callback-offer" className="btn-secondary">📞 {t.callbackMenu}</button>;
  const send = async () => {
    if (!goodCall(call)) return setError(t.callbackBadPhone);
    setError("");
    setState("sending");
    const ok = await fetch("/api/help/callback", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ request, ...call }),
    }).then((r) => r.ok).catch(() => false);
    setState(ok ? "done" : "idle");
    if (!ok) setError(t.errorGeneric);
  };
  return (
    <div className="space-y-3">
      <CallbackFields t={t} value={call} onChange={setCall} />
      {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
      <button type="button" onClick={() => void send()} disabled={state === "sending"} data-testid="callback-send" className="btn-primary">
        {state === "sending" ? t.problemSending : `📞 ${t.callbackSend}`}
      </button>
    </div>
  );
}

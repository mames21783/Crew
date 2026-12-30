"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AskCard } from "@/components/AskCard";
import { alertState, saveThisPhone, turnOffAlerts, turnOnAlerts, type AlertState } from "@/lib/web-push-client";

const ASKED_KEY = "cuadrix_push_asked";

/** Keeps this phone saved for alerts, and on Home asks once to turn them on. Phones only: a laptop has the switch in Settings. */
export function PhoneAlerts({ words }: { words: { title: string; body: string; yes: string; later: string } }) {
  const pathname = usePathname();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const state = alertState();
    if (state === "on") void saveThisPhone().catch(() => {});
    if (state !== "off" || Notification.permission !== "default" || !window.matchMedia("(pointer: coarse)").matches) return;
    let asked = false;
    try { asked = localStorage.getItem(ASKED_KEY) === "1"; } catch { /* private mode */ }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only the phone knows, after the page loads
    if (!asked) setAsk(true);
  }, []);

  if (!ask || pathname !== "/home") return null;
  const done = () => {
    try { localStorage.setItem(ASKED_KEY, "1"); } catch { /* private mode */ }
    setAsk(false);
  };
  return <AskCard words={words} busy={busy} onLater={done} onYes={() => { setBusy(true); void turnOnAlerts().catch(() => {}).finally(done); }} />;
}

export type AlertWords = { title: string; help: string; on: string; off: string; turnOn: string; turnOff: string; blocked: string; install: string; installLink: string; failed: string };

/** Settings: alerts on this phone, on or off. */
export function PhoneAlertsCard({ words }: { words: AlertWords }) {
  const [state, setState] = useState<AlertState>("none");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- only the phone knows, after the page loads
  useEffect(() => setState(alertState()), []);
  if (state === "none") return null;
  const on = state === "on";
  const flip = async () => {
    setBusy(true);
    setFailed(false);
    try {
      if (on) {
        if (await turnOffAlerts()) setState("off"); else setFailed(true);
      } else {
        const next = await turnOnAlerts();
        setState(next);
        setFailed(next === "off" && Notification.permission === "granted");
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="card mx-4 mt-3" data-testid="phone-alerts" data-state={state}>
      <div className="flex items-center gap-2">
        <h2 className="flex-1 font-semibold">🔔 {words.title}</h2>
        <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${on ? "bg-brand-light text-brand-dark" : "bg-gray-100 text-muted"}`}>{on ? words.on : words.off}</span>
      </div>
      <p className="mt-1 text-sm text-gray-600">{words.help}</p>
      {state === "blocked" && <p className="mt-2 text-sm font-medium text-amber-800">{words.blocked}</p>}
      {state === "install" && (
        <p className="mt-2 text-sm font-medium text-amber-800">{words.install} <Link href="/learn/install" className="font-semibold text-brand underline">{words.installLink}</Link></p>
      )}
      {failed && <p role="alert" className="mt-2 text-sm font-medium text-red-600">{words.failed}</p>}
      {(on || state === "off") && <button type="button" disabled={busy} onClick={() => void flip()} className="btn-secondary mt-3">{on ? words.turnOff : words.turnOn}</button>}
    </section>
  );
}

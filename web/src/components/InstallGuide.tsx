"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Dict } from "@/lib/dictionary";
import { nativeApp } from "@/lib/store-app";

/** "app" is Cuadrix already opened from its own icon (or the store app). */
export type Device = "iphone" | "iphone-chrome" | "android" | "computer" | "app";

function detect(): Device {
  if (nativeApp() || window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone) return "app";
  const ua = navigator.userAgent;
  if (/iPhone|iPod/.test(ua)) return /CriOS|FxiOS|EdgiOS/.test(ua) ? "iphone-chrome" : "iphone";
  // iPads say they are a Mac.
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iphone-chrome";
  return /Android/.test(ua) ? "android" : "computer";
}

const never = () => () => {};
/** Null until the page is running on the phone. */
export const useDevice = (): Device | null => useSyncExternalStore(never, detect, () => null);

type Tap = { text: string; icon: string; label: string };

/** What to tap, with a drawing of the button. Phones may be in either language, so buttons show both. */
function taps(t: Dict, device: Device | null): Tap[] {
  const add = { text: t.installTapAdd, icon: "➕", label: "Agregar a pantalla de inicio · Add to Home Screen" };
  const confirm = { text: t.installTapConfirm, icon: "✓", label: "Agregar · Add" };
  if (device === "iphone") return [{ text: t.installTapDots, icon: "•••", label: "" }, { text: t.installTapShare, icon: "share", label: "Compartir · Share" }, add, confirm];
  if (device === "iphone-chrome") return [{ text: t.installTapShareTop, icon: "share", label: "Compartir · Share" }, add, confirm];
  return [
    { text: t.installTapDotsAndroid, icon: "⋮", label: "" },
    { text: t.installTapAddAndroid, icon: "📲", label: "Agregar a pantalla principal · Add to Home screen" },
    { text: t.installTapInstall, icon: "✓", label: "Instalar · Install" },
  ];
}

export function installSentences(t: Dict, device: Device | null): string[] {
  return [...taps(t, device).map((s, i) => `${i + 1}. ${s.text}`), t.installThen];
}

/** The iPhone's Share button: a box with an arrow coming out of it. */
function ShareDrawing() {
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 9H6v11h12V9h-2M12 15V3M8.5 6.5 12 3l3.5 3.5" />
    </svg>
  );
}

type InstallEvent = Event & { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: string }> };

/** How to put Cuadrix on the phone's home screen. Android can do it with one tap when the browser offers it. */
export function InstallGuide({ t }: { t: Dict }) {
  const device = useDevice();
  const [offer, setOffer] = useState<InstallEvent | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const keep = (e: Event) => {
      e.preventDefault();
      setOffer(e as InstallEvent);
    };
    const installed = () => setDone(true);
    window.addEventListener("beforeinstallprompt", keep);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", keep);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  if (device === "app" || done) return <p role="status" className="rounded-2xl bg-brand-light px-4 py-4 text-[17px] font-bold text-brand-dark">✅ {t.installDone}</p>;
  if (device === "computer") return <p className="card text-[17px]">{t.installOnPhone}</p>;
  if (device === null) return null;
  return (
    <div data-testid="install-guide">
      {offer && (
        <button type="button" className="btn-primary mb-4 py-4 text-lg" onClick={async () => {
          await offer.prompt();
          if ((await offer.userChoice).outcome === "accepted") setDone(true);
          setOffer(null);
        }}>📲 {t.installNow}</button>
      )}
      {!offer && (
        <ol className="space-y-2.5">
          {taps(t, device).map((s, i) => (
            <li key={s.text} className="card">
              <p className="text-[17px] leading-snug font-bold">{i + 1}. {s.text}</p>
              <span className="mt-2.5 inline-flex min-h-12 items-center gap-2.5 rounded-xl border-2 border-gray-300 bg-gray-50 px-3.5 text-[15px] font-semibold text-gray-800">
                <span className="grid min-w-7 place-items-center text-xl leading-none" aria-hidden="true">{s.icon === "share" ? <ShareDrawing /> : s.icon}</span>
                {s.label}
              </span>
            </li>
          ))}
        </ol>
      )}
      <div className="mt-3 flex items-center gap-3 rounded-2xl bg-brand-light px-4 py-3.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon-192.png" alt="" className="h-14 w-14 shrink-0 rounded-[14px]" />
        <p className="text-[16px] leading-snug font-bold text-brand-dark">{t.installThen}</p>
      </div>
    </div>
  );
}

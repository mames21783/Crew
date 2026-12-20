"use client";

import { useState } from "react";

export type MeasureWords = {
  measure: string; measureTitle: string; measureStep1: string; measureStep2: string; measureStep3: string;
  measureOpen: string; measureSetupTitle: string; measureSetup1: string; measureSetup2: string; measureSetup3: string;
  measureSetup4: string; measureSetupDone: string; measureNoShortcut: string; measureAndroid: string;
  measureClose: string; measureShortcutName: string; measureRedo: string;
};

const KEY = "cuadrix-measure-shortcut";

/**
 * "📏 Measure": opens the iPhone's own Measure app. Web apps can't open it
 * directly (Apple gives it no link), so the owner makes a one-step Shortcut
 * once, and from then on this button runs it. Measure's white button saves a
 * photo of the measurement, which the owner adds with "From my photos".
 */
export function MeasureButton({ words, className = "btn-secondary" }: { words: MeasureWords; className?: string }) {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [platform, setPlatform] = useState<"ios" | "android" | "other">("other");

  const shortcutHref = `shortcuts://run-shortcut?name=${encodeURIComponent(words.measureShortcutName)}`;

  function tap() {
    const ua = navigator.userAgent;
    // iPadOS reports itself as a Mac; touch tells them apart.
    const os = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "ios"
      : /Android/.test(ua) ? "android" : "other";
    const made = localStorage.getItem(KEY) === "1";
    setPlatform(os);
    setReady(made);
    // Set up once already: go straight to the tape measure.
    if (made && os === "ios") window.location.href = shortcutHref;
    else setOpen(true);
  }

  function setupDone() {
    localStorage.setItem(KEY, "1");
    setReady(true);
    window.location.href = shortcutHref;
  }

  return (
    <>
      <button type="button" className={className} onClick={tap} data-testid="measure-button">{words.measure}</button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label={words.measureTitle} data-testid="measure-sheet"
          className="fixed inset-0 z-50 flex items-end bg-black/40" onClick={() => setOpen(false)}>
          <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)]"
            onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold">{words.measureTitle}</h2>
            {platform === "android" ? (
              <p className="mt-2 text-sm text-gray-700">{words.measureAndroid}</p>
            ) : (
              <>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-gray-700">
                  <li>{words.measureStep1}</li>
                  <li>{words.measureStep2}</li>
                  <li>{words.measureStep3}</li>
                </ol>
                {ready ? (
                  <>
                    <a href={shortcutHref} className="btn-primary mt-4">{words.measureOpen}</a>
                    <button type="button" className="mt-2 w-full text-sm font-semibold text-brand"
                      onClick={() => { localStorage.removeItem(KEY); setReady(false); }}>
                      {words.measureRedo}
                    </button>
                  </>
                ) : (
                  <div className="mt-4 rounded-xl bg-brand-light p-3">
                    <p className="font-semibold text-brand-dark">{words.measureSetupTitle}</p>
                    <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-gray-800">
                      <li>{words.measureSetup1}</li>
                      <li>{words.measureSetup2}</li>
                      <li>{words.measureSetup3}</li>
                      <li>{words.measureSetup4.replace("{name}", words.measureShortcutName)}</li>
                    </ol>
                    <button type="button" className="btn-primary mt-3" onClick={setupDone}>{words.measureSetupDone}</button>
                  </div>
                )}
                <p className="mt-3 text-xs text-muted">{words.measureNoShortcut}</p>
              </>
            )}
            <button type="button" className="btn-secondary mt-4" onClick={() => setOpen(false)}>{words.measureClose}</button>
          </div>
        </div>
      )}
    </>
  );
}

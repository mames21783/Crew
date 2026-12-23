"use client";

import { speakable } from "./speakable";

// The phone's own voice (free, no internet service of ours).

type Lang = "es" | "en";

const synth = () => (typeof window === "undefined" ? undefined : window.speechSynthesis);

/** False in the few browsers that can't talk; those screens stay text only. */
export const canSpeak = (): boolean => Boolean(synth()) && typeof SpeechSynthesisUtterance !== "undefined";

/** The best voice the device has for a language: a US or Mexican one first. */
function voiceFor(lang: Lang): SpeechSynthesisVoice | null {
  const voices = (synth()?.getVoices() ?? []).filter((v) => v.lang.toLowerCase().startsWith(lang));
  const prefer = lang === "es" ? ["es-us", "es-mx", "es-419"] : ["en-us"];
  const near = (v: SpeechSynthesisVoice) => prefer.includes(v.lang.toLowerCase().replace("_", "-"));
  return voices.find((v) => near(v) && v.localService) ?? voices.find(near) ?? voices[0] ?? null;
}

function utterance(text: string, lang: Lang) {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === "es" ? "es-US" : "en-US";
  const v = voiceFor(lang);
  if (v) u.voice = v;
  u.rate = 0.95;
  return u;
}

/**
 * Call this inside a tap. iPhones only let a page talk by itself (when a
 * translation arrives, say) after it has talked once from a tap; a silent word does it.
 * It also makes browsers that load their voices late get them ready.
 */
export function unlockVoice() {
  if (!canSpeak()) return;
  synth()!.getVoices();
  const u = utterance(" ", "en");
  u.volume = 0;
  synth()!.speak(u);
}

/** On pages without a microphone: be heard even if the iPhone's side switch is on silent. */
export function playOutLoud() {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (!session) return;
  try {
    session.type = "playback";
  } catch {}
}

/** Before opening the microphone, and once a page is done talking: "playback" above would keep the microphone closed. */
export function micAllowed() {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (!session) return;
  try {
    session.type = "auto";
  } catch {}
}

// Chrome can drop an utterance nobody holds, and then never says it finished.
const holding = new Set<SpeechSynthesisUtterance>();

/**
 * Says one text. `onEnd` runs exactly once, however it ends; `heard` is false when the voice
 * never started. Returns a function that cuts it off.
 */
export function speakOnDevice(text: string, lang: Lang, onEnd: (heard: boolean) => void): () => void {
  const said = speakable(text, lang);
  let finished = false;
  let started = false;
  let u: SpeechSynthesisUtterance | null = null;
  const done = () => {
    if (finished) return;
    finished = true;
    clearTimeout(guard);
    if (u) holding.delete(u);
    onEnd(started);
  };
  // Some browsers never say they finished; don't wait for them forever.
  const guard = setTimeout(done, 4000 + said.length * 120);
  if (!canSpeak() || !said) {
    clearTimeout(guard);
    queueMicrotask(done);
    return done;
  }
  u = utterance(said, lang);
  u.onstart = () => { started = true; };
  u.onend = done;
  u.onerror = done;
  holding.add(u);
  synth()!.speak(u);
  return () => {
    synth()?.cancel();
    done();
  };
}

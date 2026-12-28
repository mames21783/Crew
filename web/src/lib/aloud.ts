"use client";

import { canSpeak, speakOnDevice, unlockVoice } from "./device-voice";

// Says things out loud with the natural voice made on the server (/api/speak), played
// like any sound. The iPhone's own voice can stay silent (the side switch, or a page
// that wasn't just tapped) without telling us, so it's only the backup here.
// Customers' pages use it too, through /api/listen (ListenButton).

type Lang = "es" | "en";

let player: HTMLAudioElement | null = null;
let busy = false;

/** Voices already made, so "say it again" is instant and isn't paid for twice. */
const made = new Map<string, Promise<string | null>>();
const KEEP = 20;
const MAKE_TIMEOUT_MS = 8000;

/** A twentieth of a second of silence, as a WAV file. */
function silence(): string {
  const samples = 400;
  const v = new DataView(new ArrayBuffer(44 + samples));
  const word = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  word(0, "RIFF");
  v.setUint32(4, 36 + samples, true);
  word(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true);
  v.setUint32(28, 8000, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  word(36, "data");
  v.setUint32(40, samples, true);
  for (let i = 0; i < samples; i++) v.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([v.buffer], { type: "audio/wav" }));
}

/**
 * Call this inside a tap. iPhones only let a page make sound later on through a
 * player (or voice) that was first used in a tap, so it plays a moment of silence.
 * With the natural voice, the iPhone's own is left alone: it can mute the microphone.
 */
export function unlockAloud(natural: boolean) {
  if (!natural) return unlockVoice();
  if (busy || typeof Audio === "undefined") return;
  player ??= new Audio();
  const quiet = silence();
  player.onended = player.onerror = player.onpause = null;
  player.src = quiet;
  player.play().catch(() => {}).finally(() => setTimeout(() => URL.revokeObjectURL(quiet), 1000));
}

/** Has the voice made ahead of time. Null when it couldn't be. `lupe`: in Lupe's own voice. */
export function prepareAloud(text: string, lang: Lang, lupe = false): Promise<string | null> {
  const key = `${lupe ? "lupe:" : ""}${lang}:${text}`;
  const ready = made.get(key);
  if (ready) return ready;
  const making = fetch("/api/speak", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, lang, lupe }),
    signal: AbortSignal.timeout(MAKE_TIMEOUT_MS),
  }).then(async (res) => (res.ok ? URL.createObjectURL(await res.blob()) : null)).catch(() => null);
  made.set(key, making);
  void making.then((url) => {
    if (!url) made.delete(key);
  });
  if (made.size > KEEP) {
    const [oldest, voice] = made.entries().next().value!;
    made.delete(oldest);
    void voice.then((url) => url && URL.revokeObjectURL(url));
  }
  return making;
}

/**
 * Says one text: with the natural voice when `natural` (or a recording already being made), otherwise (or if that fails) with
 * the phone's own. `onEnd` runs exactly once; `heard` is false when no sound came out.
 * Returns a function that cuts it off.
 */
export function speakAloud(text: string, lang: Lang, natural: boolean | Promise<string | null>, onEnd: (heard: boolean) => void, lupe = false): () => void {
  let finished = false;
  let backup: (() => void) | null = null;
  let guard: ReturnType<typeof setTimeout> | undefined;
  let resumes = 0;
  const done = (heard: boolean) => {
    if (finished) return;
    finished = true;
    clearTimeout(guard);
    if (natural) busy = false;
    onEnd(heard);
  };
  const fallBack = () => {
    if (finished || backup) return;
    clearTimeout(guard);
    if (player) player.onended = player.onerror = player.onpause = null;
    player?.pause();
    if (!canSpeak()) return done(false);
    backup = speakOnDevice(text, lang, done);
  };
  if (!natural) {
    fallBack();
  } else {
    busy = true;
    void (natural === true ? prepareAloud(text, lang, lupe) : natural).then((url) => {
      if (finished) return;
      if (!url) return fallBack();
      const p = (player ??= new Audio());
      p.onended = () => done(true);
      p.onerror = fallBack;
      // Closing the microphone can pause an iPhone's sound just as it starts: carry on.
      p.onpause = () => {
        if (finished || p.ended || resumes++ >= 3) return;
        setTimeout(() => {
          if (!finished && !backup && p.paused && !p.ended) p.play().catch(fallBack);
        }, 150);
      };
      p.src = url;
      // Never wait forever for a sound that got stuck.
      guard = setTimeout(() => done(p.currentTime > 0), 6000 + text.length * 120);
      p.play().catch(fallBack);
    });
  }
  return () => {
    if (finished) return;
    finished = true;
    clearTimeout(guard);
    if (natural) busy = false;
    if (backup) backup();
    else player?.pause();
    onEnd(true); // cut off on purpose, not silent
  };
}

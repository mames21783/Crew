import "server-only";
import { clean } from "./env";
import { sayName } from "./speakable";

// Text to speech with Deepgram Aura-2: the same account and key as speech-to-text (lib/voice.ts).
// Used to read a translated message out loud, so nobody has to read to understand.
const apiKey = clean(process.env.DEEPGRAM_API_KEY, "DEEPGRAM_API_KEY");

/** True when the Deepgram key is set. */
export const speechConfigured = apiKey.length > 0;

/** Deepgram reads at most 2,000 characters in one go. Chat messages are far shorter. */
export const MAX_SPEECH_CHARS = 2000;

/** One natural voice per language. Change in Vercel with DEEPGRAM_VOICE_ES / DEEPGRAM_VOICE_EN. */
const VOICES = {
  es: clean(process.env.DEEPGRAM_VOICE_ES, "DEEPGRAM_VOICE_ES") || "aura-2-selena-es",
  en: clean(process.env.DEEPGRAM_VOICE_EN, "DEEPGRAM_VOICE_EN") || "aura-2-thalia-en",
};
/** Lupe, the helper, is male (Michael, Dec 24 2026), like his voice on the phone (LUPE_SAY_VOICE in call-rules.ts). */
const LUPE_VOICES = { es: "aura-2-javier-es", en: "aura-2-arcas-en" };

/** Which voice reads this language: part of a kept recording's name, so a new voice is never mixed with old recordings. */
export const voiceName = (lang: "en" | "es") => VOICES[lang];

/** mp3 plays in every browser; ogg (Opus) is what WhatsApp shows as a voice note. */
export type SpeechFormat = "mp3" | "ogg";

export type SpeechResult =
  | { ok: true; audio: ArrayBuffer; contentType: string; chars: number }
  | { ok: false; problem: "missing" | "invalid" | "busy" | "empty" | "other" };

export async function synthesize(text: string, lang: "en" | "es", format: SpeechFormat = "mp3", lupe = false): Promise<SpeechResult> {
  if (!speechConfigured) return { ok: false, problem: "missing" };
  const words = sayName(text, lang).trim().slice(0, MAX_SPEECH_CHARS);
  if (!words) return { ok: false, problem: "empty" };
  const url = new URL(process.env.DEEPGRAM_SPEAK_URL || "https://api.deepgram.com/v1/speak");
  url.searchParams.set("model", (lupe ? LUPE_VOICES : VOICES)[lang]);
  if (format === "ogg") {
    url.searchParams.set("encoding", "opus");
    url.searchParams.set("container", "ogg");
  } else {
    url.searchParams.set("encoding", "mp3");
  }
  // Same promise as speech-to-text: Deepgram must not keep this for model training.
  url.searchParams.set("mip_opt_out", "true");
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Token ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ text: words }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      console.error("Deepgram speak failed", res.status);
      return { ok: false, problem: res.status === 401 || res.status === 403 ? "invalid" : res.status === 429 || res.status >= 500 ? "busy" : "other" };
    }
    const audio = await res.arrayBuffer();
    if (audio.byteLength === 0) return { ok: false, problem: "other" };
    return { ok: true, audio, contentType: format === "ogg" ? "audio/ogg" : "audio/mpeg", chars: words.length };
  } catch (error) {
    console.error("Deepgram speak error", error);
    return { ok: false, problem: "busy" };
  }
}

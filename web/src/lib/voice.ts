import "server-only";
import { clean } from "./env";

// Speech to text with Deepgram (Nova-3, multilingual: Spanish, English and a mix of both).
const apiKey = clean(process.env.DEEPGRAM_API_KEY, "DEEPGRAM_API_KEY");

/** True when the Deepgram key is set. Without it, the app uses the browser's own dictation. */
export const voiceConfigured = apiKey.length > 0;

/** Longest recording we accept (about 3 minutes of compressed audio). */
export const MAX_AUDIO_BYTES = 4 * 1024 * 1024;

export type TranscribeResult = { ok: true; text: string; seconds: number } | { ok: false; problem: "missing" | "invalid" | "busy" | "other" };

export async function transcribe(audio: ArrayBuffer, contentType: string): Promise<TranscribeResult> {
  if (!voiceConfigured) return { ok: false, problem: "missing" };
  const url = new URL(process.env.DEEPGRAM_BASE_URL || "https://api.deepgram.com/v1/listen");
  url.searchParams.set("model", "nova-3");
  url.searchParams.set("language", "multi");
  url.searchParams.set("smart_format", "true");
  url.searchParams.set("punctuate", "true");
  // Tell Deepgram not to keep owners' recordings for model training (promised in the privacy note).
  url.searchParams.set("mip_opt_out", "true");
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Token ${apiKey}`, "Content-Type": contentType || "audio/webm" },
      body: audio,
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) {
      console.error("Deepgram failed", res.status);
      return { ok: false, problem: res.status === 401 || res.status === 403 ? "invalid" : res.status === 429 || res.status >= 500 ? "busy" : "other" };
    }
    const data = (await res.json()) as {
      metadata?: { duration?: number };
      results?: { channels?: { alternatives?: { transcript?: string }[] }[] };
    };
    const text = data.results?.channels?.[0]?.alternatives?.[0]?.transcript ?? "";
    return { ok: true, text: text.trim(), seconds: Number(data.metadata?.duration ?? 0) || 0 };
  } catch (error) {
    console.error("Deepgram error", error);
    return { ok: false, problem: "busy" };
  }
}

/** Proves the Deepgram key works without using any minutes (lists the account's projects). */
export async function checkVoice(): Promise<{ ok: true } | { ok: false; problem: "missing" | "invalid" | "busy" | "other" }> {
  if (!voiceConfigured) return { ok: false, problem: "missing" };
  try {
    const res = await fetch("https://api.deepgram.com/v1/projects", {
      headers: { Authorization: `Token ${apiKey}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (res.ok) return { ok: true };
    console.error("Deepgram check failed", res.status);
    return { ok: false, problem: res.status === 401 || res.status === 403 ? "invalid" : res.status === 429 || res.status >= 500 ? "busy" : "other" };
  } catch {
    return { ok: false, problem: "busy" };
  }
}

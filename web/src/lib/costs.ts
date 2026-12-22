// What Cuadrix pays for the services owners use, so the founder dashboard can
// show real costs per owner and per month. Update these when a vendor's
// price changes. Amounts are in millionths of a dollar ("micros") so that
// tiny AI calls still add up correctly.

/** Claude Opus 5.5, per million tokens (Anthropic list price, Dec 2026). */
export const AI_PRICE_PER_MTOK = {
  input: 4.0,
  output: 20.0,
  cacheRead: 0.2,
  cacheWrite: 5.0,
};

/** Claude Haiku 5.5, used for live phone calls (list price for short prompts, Dec 2026). */
export const AI_CALL_PRICE_PER_MTOK: typeof AI_PRICE_PER_MTOK = { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 };

/** Deepgram Nova-3 multilingual, pay as you go, per minute of audio. */
export const VOICE_PRICE_PER_MINUTE = 0.0092;

/** Deepgram Aura-2 text to speech, pay as you go, per 1,000 characters read out loud. */
export const SPEECH_PRICE_PER_1K_CHARS = 0.03;

export type AiUsage = {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
};

/** What one Claude call cost, in micros. */
export function aiCostMicros(usage: AiUsage, price = AI_PRICE_PER_MTOK): number {
  const n = (v: number | null | undefined) => Math.max(0, Number(v ?? 0) || 0);
  // Price per token in micros = $/MTok (1e6 micros per dollar / 1e6 tokens).
  return Math.round(
    n(usage.input_tokens) * price.input +
      n(usage.output_tokens) * price.output +
      n(usage.cache_read_input_tokens) * price.cacheRead +
      n(usage.cache_creation_input_tokens) * price.cacheWrite,
  );
}

/** Total tokens in one Claude call. */
export function aiTokens(usage: AiUsage): number {
  const n = (v: number | null | undefined) => Math.max(0, Number(v ?? 0) || 0);
  return n(usage.input_tokens) + n(usage.output_tokens) + n(usage.cache_read_input_tokens) + n(usage.cache_creation_input_tokens);
}

/** What a voice note of this many seconds cost, in micros. */
export function voiceCostMicros(seconds: number): number {
  return Math.round((Math.max(0, seconds) / 60) * VOICE_PRICE_PER_MINUTE * 1_000_000);
}

/** What reading this many characters out loud cost, in micros. */
export function speechCostMicros(chars: number): number {
  return Math.round((Math.max(0, chars) / 1000) * SPEECH_PRICE_PER_1K_CHARS * 1_000_000);
}

/** Micros to cents, for showing money. */
export function microsToCents(micros: number): number {
  return Math.round(micros / 10_000);
}

/**
 * One WhatsApp message through Twilio: Twilio's fee on every message in or out,
 * plus Meta's fee on templates (US Utility rate). Free text inside the 24-hour
 * window is free from Meta for the first 1,000 a month (Oct 2026 pricing).
 */
export const WHATSAPP_TWILIO_FEE = 0.005;
export const WHATSAPP_META_UTILITY_US = 0.0034;

export function whatsappCostMicros(template: boolean): number {
  return Math.round((WHATSAPP_TWILIO_FEE + (template ? WHATSAPP_META_UTILITY_US : 0)) * 1_000_000);
}

/**
 * One US text message through Twilio: about $0.0083 per 160-character part plus
 * roughly $0.003-0.005 carrier fee per part (registered 10DLC). Reminders run 1-3 parts.
 */
export const SMS_PER_PART = 0.0083 + 0.004;
export function smsCostMicros(text: string): number {
  // Accents (á, ñ) switch a text to UCS-2: 70 characters a part instead of 160.
  const per = /^[\x00-\x7F]*$/.test(text) ? 153 : 67;
  const parts = text.length <= (per === 153 ? 160 : 70) ? 1 : Math.ceil(text.length / per);
  return Math.round(parts * SMS_PER_PART * 1_000_000);
}

/** One email through Resend: free up to 3,000 a month, then about $0.0004 each (Pro plan). */
export const EMAIL_COST = 0.0004;

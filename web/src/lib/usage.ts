import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { aiCostMicros, aiTokens, speechCostMicros, voiceCostMicros, type AiUsage } from "@/lib/costs";

export type UsageKind = "ai_draft" | "ai_translate" | "ai_other" | "voice" | "sms" | "whatsapp" | "email" | "call" | "tts";

/**
 * Write down what a paid service cost Cuadrix, for the founder dashboard.
 * Never throws and never slows the owner down: if the setup file or the
 * secret key is missing, it quietly does nothing.
 */
export async function logUsage(businessId: string | null, kind: UsageKind, units: number, costMicros: number) {
  const db = adminClient();
  if (!db) return;
  try {
    const { error } = await db.from("usage_events").insert({
      business_id: businessId,
      kind,
      units: Math.max(0, Math.round(units * 100) / 100),
      cost_micros: Math.max(0, Math.round(costMicros)),
    });
    if (error && error.code !== "42P01" && error.code !== "PGRST205") console.error("logUsage failed", error.message);
  } catch (error) {
    console.error("logUsage failed", error);
  }
}

export function logAiUsage(businessId: string | null, kind: "ai_draft" | "ai_translate" | "ai_other", usage: AiUsage | null | undefined) {
  if (!usage) return Promise.resolve();
  return logUsage(businessId, kind, aiTokens(usage), aiCostMicros(usage));
}

export function logVoiceUsage(businessId: string | null, seconds: number) {
  return logUsage(businessId, "voice", seconds, voiceCostMicros(seconds));
}

export function logSpeechUsage(businessId: string | null, chars: number) {
  return logUsage(businessId, "tts", chars, speechCostMicros(chars));
}

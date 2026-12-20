"use server";

import { requireBusiness } from "@/lib/data";
import { getLang } from "@/lib/i18n";
import { demoAiLimitReached } from "@/lib/demo-server";
import { summarizeConversation, translateSpoken, type ConversationSummary, type SpokenLine, type TranscriptLine } from "@/lib/conversation";
import type { AiProblem } from "@/lib/ai";

/** Translate words the phone's own dictation heard (when there's no speech-to-text service). */
export async function translateHeard(text: string): Promise<SpokenLine | null> {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return null;
  if (await demoAiLimitReached(business.id)) return null;
  const lang = await getLang();
  return translateSpoken(business.id, String(text ?? "").slice(0, 3000), lang === "en" ? "en" : "es");
}

export type SummaryResponse = { ok: true; summary: ConversationSummary } | { ok: false; problem: AiProblem | "tooShort" | "notAllowed" };

/** Everything the customer asked for, and what's still missing, from the whole conversation. */
export async function summarizeVisit(lines: TranscriptLine[]): Promise<SummaryResponse> {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return { ok: false, problem: "notAllowed" };
  if (await demoAiLimitReached(business.id)) return { ok: false, problem: "busy" };
  const clean: TranscriptLine[] = (Array.isArray(lines) ? lines : []).slice(-600).map((l) => ({
    who: (l?.who === "owner" ? "owner" : "customer") as TranscriptLine["who"],
    text: String(l?.text ?? "").slice(0, 3000),
    translation: String(l?.translation ?? "").slice(0, 4000),
  })).filter((l) => l.text.trim());
  if (clean.reduce((n, l) => n + l.text.length, 0) < 20) return { ok: false, problem: "tooShort" };
  const lang = await getLang();
  return summarizeConversation(business.id, clean, lang === "en" ? "en" : "es");
}

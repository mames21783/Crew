import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { AI_MODEL, ai, aiConfigured, aiProblem, type AiProblem } from "./ai";
import { logAiUsage } from "./usage";

// The in-person translator: the owner's phone listens to the owner and the
// customer during a site visit, shows each one what the other said, and at
// the end lists everything the customer asked for so nothing is left out of
// the estimate. Only text is kept (on the owner's phone); never the audio.

export type Speaker = "owner" | "customer";
export type SpokenLine = { lang: "es" | "en"; who: Speaker; translation: string };

const SpokenSchema = z.object({ language: z.string(), translation: z.string() });

const SPOKEN_SYSTEM = `You are a live interpreter at a home-improvement site visit between a Latino trade-business owner (painting, landscaping, cleaning, construction, fencing and similar) and a homeowner in the US. Each request is one short piece of speech, transcribed by a speech-to-text service, so it may have misheard words, no punctuation, or be cut mid-sentence.

Return:
- language: the two-letter ISO 639-1 code of the language spoken ("en" or "es"). For a mix, the main one.
- translation: what was said, in the target language given with the request.

Rules:
- Translate the meaning naturally, as a friendly professional interpreter would say it out loud. Fix obvious mishearings by sound and by context (trades, rooms, materials, measurements).
- Keep every number, measurement, color, brand, product, room, date, time, price and name exactly. Never drop a detail, however small: the owner prices the job from this.
- Use trade words both sides know (for example "trim" = "molduras", "drywall" = "drywall" or "tablaroca", "deck" = "deck", "gutters" = "canaletas").
- Spanish uses "tú" toward the owner and "usted" toward the customer.
- If the speech is only filler or noise ("um", "okay", "mm-hm"), translate it briefly as it is.
- Never answer, add anything, or explain. Only translate.`;

const NAMES = { es: "Spanish", en: "English" } as const;

/**
 * Translate one piece of speech. The language decides who spoke: the owner's
 * language is the owner, the other one is the customer. Null when Claude
 * couldn't do it (no key, busy); the caller still shows the words heard.
 * With `into`, always translates to that language, whichever one was spoken.
 */
export async function translateSpoken(businessId: string, text: string, ownerLang: "es" | "en", into?: "es" | "en"): Promise<SpokenLine | null> {
  const input = text.trim().slice(0, 3000);
  if (!input || !aiConfigured) return null;
  const otherLang = ownerLang === "es" ? "en" : "es";
  try {
    const res = await ai().beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 2000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: zodOutputFormat(SpokenSchema) },
      system: [{ type: "text", text: SPOKEN_SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [{
        role: "user",
        content: `${into
          ? `Translate this to ${NAMES[into]}. Anything already in ${NAMES[into]} stays in ${NAMES[into]}.`
          : `If this is in ${NAMES[ownerLang]}, translate it to ${NAMES[otherLang]}. If it is in ${NAMES[otherLang]} (or anything else), translate it to ${NAMES[ownerLang]}.`}\n<speech>\n${input}\n</speech>`,
      }],
    });
    await logAiUsage(businessId, "ai_translate", res.usage);
    const out = res.parsed_output;
    if (res.stop_reason === "refusal" || !out) return null;
    const spoken = out.language.trim().toLowerCase().slice(0, 2);
    const who: Speaker = spoken === ownerLang ? "owner" : "customer";
    return { lang: who === "owner" ? ownerLang : otherLang, who, translation: out.translation.trim().slice(0, 4000) };
  } catch (error) {
    console.error("translateSpoken failed", error instanceof Anthropic.APIError ? `${error.status} ${error.type}` : error);
    return null;
  }
}

const SummarySchema = z.object({ asked: z.array(z.string()), questions: z.array(z.string()), job: z.string() });

const SUMMARY_SYSTEM = `You read the transcript of a site visit between a Latino trade-business owner and their customer (a US homeowner), with each line already translated. The owner is about to write the estimate and must not miss anything the customer asked for or mentioned.

Return, all in the owner's language given with the request (Spanish in "tú" form, or English):
- asked: every separate thing the customer wants, asked about, or mentioned that could change the job or the price: each area or room, each task, measurements, materials, colors and brands, quantities, extras and "while you're here" requests, things to leave alone, timing and deadlines, budget, access, pets, parking, who supplies materials, worries. One short line each, most important first. Keep numbers, colors and names exactly as said. Include small asides too. Up to 25 lines.
- questions: up to 6 short questions the owner still needs answered to price the job (missing measurements, unclear choices, things the two sides didn't agree on). Empty if nothing important is missing.
- job: the whole job described as the owner would tell their helper, in plain sentences, with every measurement, material and request from "asked" that belongs in the estimate. This text is given to the estimate builder.

Use only what was said. Never invent work, measurements or prices. If the conversation isn't about a job, return empty lists and an empty job.`;

export type ConversationSummary = { asked: string[]; questions: string[]; job: string };

export type TranscriptLine = { who: Speaker; text: string; translation: string };

export async function summarizeConversation(
  businessId: string,
  lines: TranscriptLine[],
  ownerLang: "es" | "en",
): Promise<{ ok: true; summary: ConversationSummary } | { ok: false; problem: AiProblem }> {
  if (!aiConfigured) return { ok: false, problem: "missing" };
  // Newest lines win if a very long visit doesn't fit.
  const rows: string[] = [];
  let size = 0;
  for (const l of [...lines].reverse()) {
    const row = `${l.who === "owner" ? "OWNER" : "CUSTOMER"}: ${l.text.slice(0, 1000)}${l.translation ? ` [= ${l.translation.slice(0, 1000)}]` : ""}`;
    if (size + row.length > 60_000) break;
    rows.unshift(row);
    size += row.length;
  }
  try {
    const res = await ai().beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: zodOutputFormat(SummarySchema) },
      system: [{ type: "text", text: SUMMARY_SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [{
        role: "user",
        content: `Owner's language: ${NAMES[ownerLang]}.\n<transcript>\n${rows.join("\n")}\n</transcript>`,
      }],
    });
    await logAiUsage(businessId, "ai_other", res.usage);
    const out = res.parsed_output;
    if (res.stop_reason === "refusal" || !out) return { ok: false, problem: "other" };
    const tidy = (list: string[], max: number) => list.map((s) => s.trim().slice(0, 300)).filter(Boolean).slice(0, max);
    return { ok: true, summary: { asked: tidy(out.asked, 25), questions: tidy(out.questions, 6), job: out.job.trim().slice(0, 4000) } };
  } catch (error) {
    console.error("summarizeConversation failed", error instanceof Anthropic.APIError ? `${error.status} ${error.type}` : error);
    return { ok: false, problem: aiProblem(error) };
  }
}

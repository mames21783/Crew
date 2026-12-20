import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { AI_MODEL, ai, aiConfigured } from "./ai";
import { logAiUsage } from "./usage";
import { replyLanguage } from "./google-reviews-rules";

// Reviews are translated for the owner when the page opens and are never stored
// (Google's rules). A small in-memory cache saves repeat costs on the same server.

const ReviewsSchema = z.object({
  reviews: z.array(z.object({ id: z.number(), language: z.string(), translation: z.string() })),
});

const REVIEWS_SYSTEM = `You translate Google reviews of a small Latino-owned trade business (painting, landscaping, cleaning, construction and similar) in the US, so the owner can read them.

For each review return:
- id: the same id you were given.
- language: the two-letter ISO 639-1 code of the language the review is written in (for example "en", "es", "pt"). For a mix, the main one.
- translation: the review in the target language. If it is already in the target language, return it unchanged.

Rules:
- Translate faithfully, including complaints. Never soften, add, explain or answer.
- Keep names, numbers, prices, dates and emojis exactly.`;

const ReplySchema = z.object({ translation: z.string() });

const REPLY_SYSTEM = `You translate a business owner's public reply to a Google review. The owner wrote it in Spanish (or sometimes English); it will be posted under the review in the reviewer's language.

Rules:
- Translate naturally, warm and professional, the way a small business owner would reply in public.
- Keep the meaning exactly. Never add promises, discounts, apologies or details the owner didn't write.
- Keep names, numbers, phone numbers, links and emojis exactly.
- If it is already in the target language, return it unchanged (fix only obvious typos).
- Only translate. Never answer or explain.`;

export type ReviewText = { lang: string; text: string };

const cache = new Map<string, ReviewText>();
const LANG_NAMES: Record<string, string> = { es: "Spanish", en: "English" };

/**
 * The reviews in the owner's language, by position. Missing entries mean "show the
 * original" (no key, Claude busy, spend ceiling). One Claude call for the whole page.
 */
export async function translateReviews(businessId: string, comments: { key: string; text: string }[], to: "es" | "en"): Promise<(ReviewText | null)[]> {
  const out: (ReviewText | null)[] = comments.map((c) => (c.text.trim() ? cache.get(`${to}|${c.key}`) ?? null : { lang: to, text: "" }));
  const todo = comments.map((c, i) => ({ ...c, i })).filter((c) => !out[c.i]).slice(0, 30);
  if (!todo.length || !aiConfigured) return out;
  try {
    const res = await ai().beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: zodOutputFormat(ReviewsSchema) },
      system: [{ type: "text", text: REVIEWS_SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [{
        role: "user",
        content: `Target language: ${LANG_NAMES[to]}.\n<reviews>\n${JSON.stringify(todo.map((c) => ({ id: c.i, text: c.text.slice(0, 3000) })))}\n</reviews>`,
      }],
    });
    await logAiUsage(businessId, "ai_translate", res.usage);
    if (res.stop_reason === "refusal" || !res.parsed_output) return out;
    for (const r of res.parsed_output.reviews) {
      const c = todo.find((x) => x.i === r.id);
      if (!c) continue;
      const t = { lang: replyLanguage(r.language), text: r.translation.trim().slice(0, 6000) };
      out[c.i] = t;
      if (cache.size > 2000) cache.clear();
      cache.set(`${to}|${c.key}`, t);
    }
  } catch (error) {
    console.error("translateReviews failed", error instanceof Anthropic.APIError ? `${error.status} ${error.type}` : error);
  }
  return out;
}

/** The owner's reply in the reviewer's language. Null if it couldn't be made. */
export async function translateReply(businessId: string, text: string, toLang: string): Promise<string | null> {
  const input = text.trim().slice(0, 3000);
  if (!input || !aiConfigured) return null;
  const lang = replyLanguage(toLang);
  try {
    const res = await ai().beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: zodOutputFormat(ReplySchema) },
      system: [{ type: "text", text: REPLY_SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: `Target language (ISO 639-1): ${lang}.\n<reply>\n${input}\n</reply>` }],
    });
    await logAiUsage(businessId, "ai_translate", res.usage);
    if (res.stop_reason === "refusal" || !res.parsed_output) return null;
    return res.parsed_output.translation.trim().slice(0, 4000) || null;
  } catch (error) {
    console.error("translateReply failed", error instanceof Anthropic.APIError ? `${error.status} ${error.type}` : error);
    return null;
  }
}

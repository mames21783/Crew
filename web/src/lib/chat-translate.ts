import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { AI_MODEL, ai, aiConfigured } from "./ai";
import { logAiUsage } from "./usage";

const ChatSchema = z.object({ language: z.string(), translation: z.string() });

const CHAT_SYSTEM = `You translate WhatsApp messages between a Latino trade-business owner (painting, landscaping, cleaning, construction and similar) and their customer in the US.

Return:
- language: the two-letter ISO 639-1 code of the language the message is written in (for example "en" or "es"). For a mix, the main one.
- translation: the message in the target language.

Rules:
- Translate naturally, the way a friendly professional would text. Keep the tone, and keep it short like a chat.
- Keep names, numbers, prices, dates, times, addresses, colors, product names, links and emojis exactly.
- Use trade words a US homeowner or a Latino tradesperson would use (for example "trim" = "molduras", "drywall" = "drywall" or "tablaroca").
- Spanish uses "usted" toward a customer and "tú" toward the owner.
- If the message is already in the target language, return it unchanged.
- Never answer the message, add anything, or explain. Only translate.`;

const NAMES: Record<string, string> = { es: "Spanish", en: "English" };

export type ChatTranslation = { lang: string; text: string };

/**
 * Translate one chat message into the target language. Null when the
 * translation couldn't be made (no key, Claude busy); callers keep the original.
 */
export async function translateChat(businessId: string, text: string, to: "es" | "en", towardCustomer: boolean): Promise<ChatTranslation | null> {
  const input = text.trim().slice(0, 3000);
  if (!input) return { lang: to, text: "" };
  if (!aiConfigured) return null;
  try {
    const res = await ai().beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: zodOutputFormat(ChatSchema) },
      system: [{ type: "text", text: CHAT_SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [{
        role: "user",
        content: `Target language: ${NAMES[to]}. This message is written ${towardCustomer ? "by the owner to their customer" : "by the customer to the owner"}.\n<message>\n${input}\n</message>`,
      }],
    });
    await logAiUsage(businessId, "ai_translate", res.usage);
    const out = res.parsed_output;
    if (res.stop_reason === "refusal" || !out) return null;
    const lang = out.language.trim().toLowerCase().slice(0, 2) || "";
    return { lang, text: out.translation.trim().slice(0, 4000) };
  } catch (error) {
    console.error("translateChat failed", error instanceof Anthropic.APIError ? `${error.status} ${error.type}` : error);
    return null;
  }
}

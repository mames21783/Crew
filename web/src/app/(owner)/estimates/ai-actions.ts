"use server";

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { requireBusiness } from "@/lib/data";
import { AI_MODEL, ai, aiConfigured, aiProblem, type AiProblem } from "@/lib/ai";
import { customCatalog, draftToRows, packCatalog, type DraftResult } from "@/lib/packs/draft";
import { PACKS } from "@/lib/packs";
import { logAiUsage } from "@/lib/usage";
import { aiLimitReached } from "@/lib/demo-server";
import { getLang } from "@/lib/i18n";

const DraftSchema = z.object({
  title: z.string(),
  calculators: z.array(
    z.object({
      pack: z.string(),
      values: z.array(z.object({ field: z.string(), value: z.string() })),
    }),
  ),
  extra_lines: z.array(
    z.object({
      kind: z.enum(["labor", "material", "other"]),
      es: z.string(),
      en: z.string(),
      quantity: z.number(),
      unit_price_dollars: z.number().nullable(),
    }),
  ),
  custom_items: z.array(z.object({ id: z.string(), quantity: z.number() })),
  to_confirm: z.array(z.string()),
  message: z.string(),
});

// The same for every business, so Claude can reuse it between requests (cheaper and faster).
const DRAFT_SYSTEM = `You help Latino trade-business owners in the US write estimates. The owner speaks or types in Spanish, English or a mix of both, often informally. You turn what they say into a draft estimate in the Cuadrix app.

The text is often a voice transcript with misheard words. Read it by sound and by context, using the business's trades: for example "afants instament for 310" is most likely "a fence estimate for 310 (feet)", "ciclon" or "chainlin" is chain link, and "pies" or "ft" after a number is linear feet. Make your best reading instead of giving up, and put anything you had to guess in to_confirm.

How the app works:
- Cuadrix has calculators ("packs"). Each one turns a few measurements into priced materials and labor using the owner's own prices. You never compute materials yourself: pick the right calculator and fill in the measurements the owner gave.
- The owner may also have their own items with their own prices (listed with the job). When the owner mentions one of them, put its id and quantity in custom_items instead of extra_lines. Leave custom_items empty otherwise.
- Anything no calculator or own item covers goes in extra_lines.

Rules:
1. Use a calculator whenever one fits the job. Fill only the fields the owner said or clearly implied (for example "dos puertas" means gates = 2; "de vinil" means material = "vinyl"). Leave everything else out so the defaults apply. Values are strings: numbers as plain digits ("200", "4.5"), checks as "true" or "false", choices as the exact option value.
2. Convert units to what the field asks for (yards to feet, etc.). If a key measurement is missing, leave it out and ask about it in to_confirm.
3. extra_lines are only for work or items that no chosen calculator already covers. Never repeat something a calculator adds. "es" is a short, clean Spanish description for the owner; "en" is a clear, professional English description for a US homeowner. quantity defaults to 1.
4. Never invent prices. Set unit_price_dollars only when the owner said a price for that line; otherwise null, and the owner fills it in.
5. to_confirm: up to 4 short questions for the owner about missing details that would change the price, written in the owner's app language given with the job (Spanish in tú form, or English). Empty if nothing important is missing.
6. title: a short job title (max 8 words) in the owner's app language. Cuadrix puts it in the customer's language when the estimate is saved. Name the work itself, never something like "New estimate". If you can't tell what the work is, return an empty title.
7. message: one or two friendly, professional sentences from the business to the customer, in the owner's app language (Cuadrix puts it in the customer's language when saved). No prices, no dates and no promises the owner didn't make. The customer reads it on the finished estimate, right above the prices the owner fills in, so never say an estimate, quote or details will come later, even when the job details are missing: then just thank them for the opportunity.
8. If the text isn't about a job at all, return no calculators, no lines, and ask in to_confirm what the job is.

Calculators:

${packCatalog()}`;

export type DraftResponse = ({ ok: true } & DraftResult) | { ok: false; problem: AiProblem | "tooShort" | "notAllowed" };

/** Turn the owner's spoken or typed description of a job into estimate lines. */
export async function draftEstimate(text: string, customerLang: "en" | "es"): Promise<DraftResponse> {
  const { business, role } = await requireBusiness();
  if (await aiLimitReached(business.id)) return { ok: false, problem: "busy" };
  if (role !== "owner" && role !== "office") return { ok: false, problem: "notAllowed" };
  const job = String(text ?? "").trim().slice(0, 4000);
  if (job.length < 5) return { ok: false, problem: "tooShort" };
  if (!aiConfigured) return { ok: false, problem: "missing" };
  const lang = customerLang === "es" ? "es" : "en";
  const appLang = await getLang();
  const ownPacks = PACKS.filter((p) => (business.trades ?? []).includes(p.trade as never)).map((p) => p.id);

  try {
    const res = await ai().beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: zodOutputFormat(DraftSchema) },
      system: [{ type: "text", text: DRAFT_SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [
        {
          role: "user",
          content: `Business trades: ${(business.trades ?? []).join(", ") || "not set"}${ownPacks.length ? ` (prefer these calculators: ${ownPacks.join(", ")})` : ""}.
Customer's language: ${lang === "en" ? "English" : "Spanish"}.
Owner's app language (write to_confirm, title and message in it): ${appLang === "en" ? "English" : "Spanish"}.
${business.custom_items.length ? `\nThe owner's own items:\n${customCatalog(business.custom_items)}\n` : ""}
The owner's description of the job:
<job>
${job}
</job>`,
        },
      ],
    });
    await logAiUsage(business.id, "ai_draft", res.usage);
    if (res.stop_reason === "refusal" || !res.parsed_output) return { ok: false, problem: "other" };
    return { ok: true, ...draftToRows(res.parsed_output, lang, business.price_book, business.calc_settings, job, business.custom_items, appLang) };
  } catch (error) {
    console.error("draftEstimate failed", error instanceof Anthropic.APIError ? `${error.status} ${error.type}` : error);
    return { ok: false, problem: aiProblem(error) };
  }
}

const TranslateSchema = z.object({ lines: z.array(z.string()), message: z.string() });

const TRANSLATE_SYSTEM = `You translate estimate text written by a Latino trade-business owner in Spanish into clear, professional English for a US homeowner. Keep each line short, like a line on an invoice. Keep numbers, sizes and brand names exactly. Do not add work, prices or promises. Return the lines in the same order and the same count. If the message is empty, return an empty message.`;

export type TranslateResponse = { ok: true; lines: string[]; message: string } | { ok: false; problem: AiProblem | "notAllowed" };

/** Polished English for an English-speaking customer's copy of the estimate. */
export async function translateEstimate(lines: string[], message: string): Promise<TranslateResponse> {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return { ok: false, problem: "notAllowed" };
  if (await aiLimitReached(business.id)) return { ok: false, problem: "busy" };
  if (!aiConfigured) return { ok: false, problem: "missing" };
  const input = lines.slice(0, 100).map((l) => String(l ?? "").slice(0, 500));
  const msg = String(message ?? "").slice(0, 2000);
  if (input.every((l) => !l.trim()) && !msg.trim()) return { ok: true, lines: input.map(() => ""), message: "" };

  try {
    const res = await ai().beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: zodOutputFormat(TranslateSchema) },
      system: TRANSLATE_SYSTEM,
      messages: [{ role: "user", content: JSON.stringify({ lines: input, message: msg }) }],
    });
    await logAiUsage(business.id, "ai_translate", res.usage);
    const out = res.parsed_output;
    if (res.stop_reason === "refusal" || !out || out.lines.length !== input.length) return { ok: false, problem: "other" };
    return { ok: true, lines: out.lines.map((l, i) => (input[i].trim() ? l.trim().slice(0, 500) : "")), message: out.message.trim().slice(0, 2000) };
  } catch (error) {
    console.error("translateEstimate failed", error instanceof Anthropic.APIError ? `${error.status} ${error.type}` : error);
    return { ok: false, problem: aiProblem(error) };
  }
}

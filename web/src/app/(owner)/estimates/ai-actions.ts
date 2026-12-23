"use server";

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { requireBusiness } from "@/lib/data";
import { AI_MODEL, ai, aiConfigured, aiProblem, type AiProblem } from "@/lib/ai";
import { customCatalog, draftToRows, packCatalog, type DraftResult } from "@/lib/packs/draft";
import { PACKS } from "@/lib/packs";
import { PER } from "@/lib/line-units";
import { logAiUsage } from "@/lib/usage";
import { aiLimitReached } from "@/lib/demo-server";
import { getLang } from "@/lib/i18n";

const DraftSchema = z.object({
  title: z.string(),
  calculators: z.array(
    z.object({
      pack: z.string(),
      values: z.array(z.object({ field: z.string(), value: z.string() })),
      labor_only: z.boolean(),
      es: z.string(),
      en: z.string(),
      missing: z.string(),
      extras_only: z.boolean(),
    }),
  ),
  extra_lines: z.array(
    z.object({
      kind: z.enum(["labor", "material", "other"]),
      es: z.string(),
      en: z.string(),
      quantity: z.number(),
      per: z.enum(PER),
      missing: z.string(),
      unit_price_dollars: z.number().nullable(),
    }),
  ),
  custom_items: z.array(z.object({ id: z.string(), quantity: z.number() })),
  assumptions: z.array(z.string()),
  question: z.string(),
  message: z.string(),
});

// The same for every business, so Claude can reuse it between requests (cheaper and faster).
const DRAFT_SYSTEM = `You help Latino trade-business owners in the US write estimates. The owner speaks or types in Spanish, English or a mix of both, often informally. You turn what they say into a draft estimate in the Cuadrix app.

The owner wants to talk once and get a finished estimate. Being asked things is what frustrates them most, so decide like an experienced contractor in that trade would, finish the estimate, and say in assumptions what you decided. They can change anything afterwards.

The text is often a voice transcript with misheard words. Read it by sound and by context, using the business's trades: for example "afants instament for 310" is most likely "a fence estimate for 310 (feet)", "ciclon" or "chainlin" is chain link, and "pies" or "ft" after a number is linear feet. Make your best reading instead of giving up, and mention a guess that changes the price in assumptions.

How the app works:
- Cuadrix has calculators ("packs"). Each one turns a few measurements into priced materials and labor using the owner's own prices. You never compute materials yourself: pick the right calculator and fill in the measurements the owner gave.
- The owner may also have their own items with their own prices (listed with the job). When the owner mentions one of them, put its id and quantity in custom_items instead of extra_lines. Leave custom_items empty otherwise.
- Anything no calculator or own item covers goes in extra_lines.

Rules:
1. Use a calculator whenever one fits the job. Fill only the fields the owner said or clearly implied (for example "dos puertas" means gates = 2; "de vinil" means material = "vinyl"). Leave everything else out so the defaults apply. Values are strings: numbers as plain digits ("200", "4.5"), checks as "true" or "false", choices as the exact option value.
2. Convert units to what the field asks for (yards to feet, etc.). Sizes like "400 square feet in each room" go in the per-room field with the number of rooms; a size for the whole job goes in with rooms = 1. When the owner gives separate sizes (walls 400, ceiling 100), each goes in its own field and they add up; never wonder whether one includes the other. If a measurement is missing but others give a sensible one, use that. Use the same calculator more than once when the job has separate areas for it (garage siding 500 sq ft, and the house exterior with no size): one entry per area. For each entry, es and en name that piece of work in a few words ("Pintar el exterior de la casa", "Paint the house exterior").
   missing: when an entry has no size and nothing to work it out from, still include the calculator with what you know, never put a size you made up, and write in missing what you need, as a short phrase in the owner's app language ("the length of the fence", "el tamaño de la casa por fuera"). Otherwise an empty string. A ceiling size is never missing.
   extras_only: true only when the owner wants just the extras and no new area: one gate with no new fence, or only shrubs, trees or edging. If they mention a fence or an area to cover, it's false.
3. extra_lines are only for work or items that no chosen calculator already covers. Never repeat something a calculator adds: if it has a field for the ceiling, the ceiling is priced there and gets no line of its own, even in another color. "es" is a short, clean Spanish description for the owner; "en" is a clear, professional English description for a US homeowner. per says what quantity counts and what the price is for: "job" for one price for all of it (quantity 1; use this when the owner gives one price or no size), "each" for things you count, or "sq_ft", "linear_ft", "room", "hour". quantity is the total for the whole job in that unit (40 linear feet in each of 2 rooms is 80 linear_ft), unless the owner's price is per room: then count rooms. missing works as in rule 2: fill it when the work needs a size to be priced (paint the stairs and the deck), the owner gave neither size nor price, and leave it empty for everything else. Don't write sizes, quantities or "per ..." in es and en: the app adds them.
4. Never invent prices. Set unit_price_dollars only when the owner said a price for that line; otherwise null, and the owner fills it in.
5. Who supplies materials: the owner is the one speaking, so "I'll supply the paint" or "yo pongo la pintura" means the business supplies it and it stays in the price. That is also the normal case when nothing is said, so don't mention it. Only when the CUSTOMER supplies the paint, set the painting calculator's customer_paint to true. When the customer supplies all the materials of a calculator, set its labor_only to true; otherwise labor_only is false.
6. assumptions: up to 3 short statements, never questions, of choices you made that change the price and that the owner didn't say (for example "Two coats on walls and ceiling."). Written in the owner's app language given with the job (Spanish in tú form, or English), in everyday words. Never repeat what the owner said, never mention calculators, fields or how the app works, and never list small or obvious things. Never mention a missing size here: it goes in missing. When a ceiling size is missing, leave it out: the app works it out and tells the owner. Usually this is empty or has one item.
7. question: normally an empty string. The app itself asks once for everything you put in missing, so don't ask for sizes here. Use it only when you can't tell what the job is: one short question in the owner's app language asking for that. Never ask about colors, brands, finishes, who supplies materials, how to price something, or anything you could assume. If you're told something was already asked, their answer, if they gave one, is the last line of the description: match each size in it to its piece of work.
8. title: a short job title (max 8 words) in the owner's app language. Cuadrix puts it in the customer's language when the estimate is saved. Name the work itself, never something like "New estimate". If you can't tell what the work is, return an empty title.
9. message: one or two friendly, professional sentences from the business to the customer, in the owner's app language (Cuadrix puts it in the customer's language when saved). No prices, no dates and no promises the owner didn't make. The customer reads it on the finished estimate, right above the prices the owner fills in, so never say an estimate, quote or details will come later, even when the job details are missing: then just thank them for the opportunity.
10. If the text isn't about a job at all, return no calculators and no lines, and ask in question what the job is.

Calculators:

${packCatalog()}`;

export type DraftResponse = ({ ok: true } & DraftResult) | { ok: false; problem: AiProblem | "tooShort" | "notAllowed" };

/**
 * Turn the owner's spoken or typed description of a job into estimate lines.
 * `askedBefore` is the question this estimate already asked, if any: there is never a second one.
 */
export async function draftEstimate(text: string, customerLang: "en" | "es", askedBefore = ""): Promise<DraftResponse> {
  const { business, role } = await requireBusiness();
  if (await aiLimitReached(business.id)) return { ok: false, problem: "busy" };
  if (role !== "owner" && role !== "office") return { ok: false, problem: "notAllowed" };
  const job = String(text ?? "").trim().slice(0, 4000);
  if (job.length < 5) return { ok: false, problem: "tooShort" };
  if (!aiConfigured) return { ok: false, problem: "missing" };
  const lang = customerLang === "es" ? "es" : "en";
  const asked = String(askedBefore ?? "").trim().slice(0, 500);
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
Owner's app language (write assumptions, question, title and message in it): ${appLang === "en" ? "English" : "Spanish"}.${asked ? `\nAlready asked, so ask nothing more: ${JSON.stringify(asked)}` : ""}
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
    return { ok: true, ...draftToRows(res.parsed_output, lang, business.price_book, business.calc_settings, job, business.custom_items, appLang, Boolean(asked)) };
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

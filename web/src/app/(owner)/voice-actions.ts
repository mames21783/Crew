"use server";

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { requireBusiness } from "@/lib/data";
import { AI_MODEL, ai, aiConfigured, aiProblem, type AiProblem } from "@/lib/ai";
import { customCatalog } from "@/lib/packs/draft";
import { logAiUsage } from "@/lib/usage";
import { aiLimitReached } from "@/lib/demo-server";
import { getLang } from "@/lib/i18n";
import { CUSTOMER_SOURCES } from "@/config/sources";
import { cleanHeard, type EstimateChange, type HeardCustomer } from "@/lib/voice-forms";

// Filling in a form by talking. These only read what the owner said and hand it back
// to the screen; nothing is saved until the owner taps Save.

type Problem = AiProblem | "tooShort" | "notAllowed";

async function ask<T extends z.ZodType>(schema: T, system: string, content: string, businessId: string): Promise<{ ok: true; out: z.infer<T> } | { ok: false; problem: Problem }> {
  if (await aiLimitReached(businessId)) return { ok: false, problem: "busy" };
  if (!aiConfigured) return { ok: false, problem: "missing" };
  try {
    const res = await ai().beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: zodOutputFormat(schema) },
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content }],
    });
    await logAiUsage(businessId, "ai_other", res.usage);
    if (res.stop_reason === "refusal" || !res.parsed_output) return { ok: false, problem: "other" };
    return { ok: true, out: res.parsed_output as z.infer<T> };
  } catch (error) {
    console.error("voice form failed", error instanceof Anthropic.APIError ? `${error.status} ${error.type}` : error);
    return { ok: false, problem: aiProblem(error) };
  }
}

const CustomerSchema = z.object({
  name: z.string(),
  phone: z.string(),
  address: z.string(),
  email: z.string(),
  language: z.enum(["", "en", "es"]),
  source: z.string(),
  notes: z.string(),
});

const CUSTOMER_SYSTEM = `You fill in a customer's contact card for a Latino trade-business owner in the US. The owner says the details out loud in Spanish, English or a mix; you get a voice transcript, which may have misheard words. Sometimes the card already has details and the owner is only fixing one of them.

Return every field. Use an empty string for anything the owner didn't say this time, so what's already on the card stays.
- name: the customer's name with normal capitals, no titles unless said. Spelled-out letters win over how the name sounded.
- phone: digits only. Spoken numbers in either language become digits ("nueve catorce" is 914, "double five" is 55). Never add or guess a missing digit.
- address: a US address written the normal way ("12 Main Street, White Plains, NY 10601"). Leave out the parts that weren't said; never guess a town, state or ZIP.
- email: only a full address, written normally ("arroba" or "at" is @, "punto" or "dot" is a period).
- language: "en" or "es" only when the owner says which language the customer speaks.
- source: how the customer found the business, only when said, as one of: ${CUSTOMER_SOURCES.join(", ")}. Otherwise empty.
- notes: anything else useful about the customer (gate code, dog, best hours), short, in the language the owner spoke.
When fixing something already on the card, return that field complete and corrected.`;

/** The owner says who the customer is; the form gets filled in. */
export async function hearCustomer(text: string, card: Partial<Record<"name" | "phone" | "address" | "email", string>>): Promise<{ ok: true; heard: HeardCustomer } | { ok: false; problem: Problem }> {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return { ok: false, problem: "notAllowed" };
  const words = String(text ?? "").trim().slice(0, 2000);
  if (words.length < 3) return { ok: false, problem: "tooShort" };
  const now = Object.fromEntries((["name", "phone", "address", "email"] as const).map((k) => [k, String(card?.[k] ?? "").slice(0, 300)]));
  const res = await ask(CustomerSchema, CUSTOMER_SYSTEM, `On the card now:\n${JSON.stringify(now)}\n\nThe owner said:\n<speech>\n${words}\n</speech>`, business.id);
  return res.ok ? { ok: true, heard: cleanHeard(res.out, CUSTOMER_SOURCES) } : res;
}

const ChangeSchema = z.object({
  lines: z.array(z.object({
    action: z.enum(["update", "remove", "add"]),
    line: z.number().nullable(),
    own_item: z.string().nullable(),
    kind: z.enum(["labor", "material", "other"]).nullable(),
    es: z.string().nullable(),
    en: z.string().nullable(),
    quantity: z.number().nullable(),
    unit_price_dollars: z.number().nullable(),
  })),
  title: z.string().nullable(),
  discount: z.object({ kind: z.enum(["percent", "amount"]), value: z.number() }).nullable(),
  tax_percent: z.number().nullable(),
  unclear: z.string(),
});

const CHANGE_SYSTEM = `You change an estimate the way its owner asks. The owner runs a Latino trade business in the US and says the change out loud in Spanish, English or a mix; you get a voice transcript, which may have misheard words. Work out which line they mean from the words and the trade.

You get the estimate's lines, numbered from 1, and return only what changes:
- lines: one entry per line to change.
  - action "update": give the line number and only the fields that change; everything else null.
  - action "remove": give the line number; everything else null.
  - action "add": line is null. es is a short, clean Spanish description, en a clear, professional English one for a homeowner. quantity is 1 unless said. When they give a size but no price, keep quantity 1 and put the size in the text ("Paint ceiling (200 sq ft)"). When the price is per square foot, foot, room or hour, end the text with it, like "(per sq ft)" and "(por pie²)". If it's one of the owner's own items, put its id in own_item and leave es and en null.
  - To reword a line, give both es and en.
- title, discount, tax_percent: only when asked, otherwise null. A discount of 0 takes it off. Write the title in the owner's app language.
- unclear: when you can't tell what they want or which line they mean, change nothing and put one short question here, in the owner's app language (Spanish in tú form). Otherwise an empty string.

Prices:
- unit_price_dollars is the price of one unit. If the owner gives a price for the whole line, divide it by the quantity. If a line has quantity 1 and its size in the text ("(200 sq ft)") and they give a price per unit, set quantity to the size and reword the text to end with the unit ("(per sq ft)").
- You may work out a price only from what they said ("10% more", "take 50 off the painting", "charge 900 for all the painting").
- Never invent a price. For a new line without a price, use null.
- If they ask for a new total for the whole estimate, use a discount in dollars to reach it when it's lower (before tax); when it's higher, ask in unclear which line should go up.

When the message says what the app just asked for, the owner is answering that: a bare number or a few words go there (a number asked as a price is the line's price, following the rules above). Put it on another line only when they clearly name one. They may answer several missing things at once.

Do nothing they didn't ask for.`;

export type EstimateNow = {
  lines: { description: string; customer: string; kind: string; quantity: string; price: string }[];
  title: string;
  discount: string;
  tax_percent: string;
};

/**
 * The owner says what to change; the screen applies it, says it back and can undo it.
 * `asked` is what the estimate is missing, the one the app just asked for first.
 */
export async function hearEstimateChange(text: string, estimate: EstimateNow, asked?: string[]): Promise<{ ok: true; change: EstimateChange } | { ok: false; problem: Problem }> {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return { ok: false, problem: "notAllowed" };
  const words = String(text ?? "").trim().slice(0, 2000);
  // "5" is a whole answer when the app asked for a price.
  if (words.length < (asked?.length ? 1 : 3)) return { ok: false, problem: "tooShort" };
  const appLang = await getLang();
  const clip = (s: unknown, max: number) => String(s ?? "").slice(0, max);
  const lines = (Array.isArray(estimate?.lines) ? estimate.lines : []).slice(0, 100).map((l, i) => ({
    line: i + 1, description: clip(l?.description, 500), customer_text: clip(l?.customer, 500), kind: clip(l?.kind, 10), quantity: clip(l?.quantity, 20), unit_price_dollars: clip(l?.price, 20),
  }));
  const wants = (Array.isArray(asked) ? asked : []).slice(0, 30).map((a) => clip(a, 60));
  const res = await ask(ChangeSchema, CHANGE_SYSTEM, `Owner's app language: ${appLang === "en" ? "English" : "Spanish"}.
${business.custom_items.length ? `\nThe owner's own items:\n${customCatalog(business.custom_items)}\n` : ""}
The estimate now:
${JSON.stringify({ title: clip(estimate?.title, 160), lines, discount: clip(estimate?.discount, 40), tax_percent: clip(estimate?.tax_percent, 20) })}
${wants.length ? `\nThe app just asked for: ${wants[0]}.${wants.length > 1 ? ` Also missing: ${wants.slice(1).join("; ")}.` : ""}\n` : ""}
The owner said:
<speech>
${words}
</speech>`, business.id);
  return res.ok ? { ok: true, change: res.out } : res;
}

import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { AI_MODEL, ai, aiConfigured } from "./ai";
import { logAiUsage } from "./usage";

// Turns a WhatsApp conversation into a short note on the customer, in the
// owner's language, so the customer's history shows what was agreed.

const SummarySchema = z.object({ summary: z.string() });

const SUMMARY_SYSTEM = `You summarize WhatsApp conversations between a Latino trade-business owner and their customer, for a note in the customer's file.

Write 1 to 3 short lines, each starting with "• ", in the language you are told. Keep only what matters for the job: what the customer asked for, prices, dates and times agreed, colors or materials, and the next step and who does it. Keep names, numbers and dates exactly. No greetings, no small talk, no opinions. If nothing important was said, write one short line saying what the chat was about.`;

/** Quiet this long before a conversation is summarized on its own. */
export const SUMMARY_QUIET_MINUTES = 30;

type Lang = "es" | "en";
type Msg = { direction: "in" | "out"; body: string; body_lang: string; translation: string; kind: string; created_at: string };

/** The owner's-language text of each message, as the owner reads it. */
function ownerText(m: Msg, ownerLang: Lang) {
  if (m.kind === "estimate" || m.kind === "invoice") return m.translation || m.body;
  if (m.kind === "media") return "📎";
  return m.body_lang && m.body_lang !== ownerLang && m.translation ? m.translation : m.body;
}

/**
 * Summarizes everything since the last summary into one customer note.
 * Returns true when a note was saved.
 */
export async function summarizeConversation(db: SupabaseClient, conversationId: string): Promise<boolean> {
  if (!aiConfigured) return false;
  const { data: conv } = await db.from("conversations")
    .select("id, business_id, customer_id, summarized_until, businesses (owner_language), customers (name)")
    .eq("id", conversationId).single();
  if (!conv) return false;
  const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v);
  const ownerLang: Lang = one(conv.businesses as unknown as { owner_language: string } | null)?.owner_language === "en" ? "en" : "es";
  const name = one(conv.customers as unknown as { name: string } | null)?.name ?? "";
  let query = db.from("messages").select("direction, body, body_lang, translation, kind, created_at")
    .eq("conversation_id", conv.id).lte("created_at", new Date().toISOString()).order("created_at", { ascending: true }).limit(200);
  if (conv.summarized_until) query = query.gt("created_at", conv.summarized_until);
  const { data } = await query;
  const messages = (data ?? []) as Msg[];
  if (!messages.length) return false;
  const until = messages[messages.length - 1].created_at;

  const transcript = messages.map((m) => `${m.direction === "out" ? "Owner" : name || "Customer"}: ${ownerText(m, ownerLang)}`).join("\n").slice(0, 12000);
  try {
    const res = await ai().beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 2000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: zodOutputFormat(SummarySchema) },
      system: [{ type: "text", text: SUMMARY_SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: `Write it in ${ownerLang === "es" ? "Spanish (tú form)" : "English"}.\n<chat>\n${transcript}\n</chat>` }],
    });
    await logAiUsage(conv.business_id, "ai_other", res.usage);
    const summary = res.parsed_output?.summary.trim();
    if (res.stop_reason === "refusal" || !summary) return false;
    // Claim this stretch first, so two screens opening at once don't save it twice.
    const { data: claimed } = await db.from("conversations").update({ summarized_until: until }).eq("id", conv.id)
      .filter("summarized_until", conv.summarized_until ? "eq" : "is", conv.summarized_until ?? null).select("id");
    if (!claimed?.length) return false;
    const { error } = await db.from("customer_notes").insert({
      business_id: conv.business_id, customer_id: conv.customer_id, created_by: null,
      body: `💬 WhatsApp:\n${summary}`.slice(0, 1000),
    });
    if (error) {
      console.error("chat summary note failed", error.message);
      await db.from("conversations").update({ summarized_until: conv.summarized_until }).eq("id", conv.id);
      return false;
    }
    return true;
  } catch (error) {
    console.error("summarizeConversation failed", error instanceof Anthropic.APIError ? `${error.status} ${error.type}` : error);
    return false;
  }
}

/** Summarizes this business's conversations that went quiet with new messages since their last summary. At most 3 at a time. */
export async function summarizeQuietConversations(db: SupabaseClient, businessId: string, customerId?: string) {
  const quiet = new Date(Date.now() - SUMMARY_QUIET_MINUTES * 60 * 1000).toISOString();
  let query = db.from("conversations").select("id, last_message_at, summarized_until")
    .eq("business_id", businessId).not("last_message_at", "is", null).lte("last_message_at", quiet)
    .order("last_message_at", { ascending: false }).limit(20);
  if (customerId) query = query.eq("customer_id", customerId);
  const { data, error } = await query;
  if (error) return;
  const due = (data ?? []).filter((c) => !c.summarized_until || new Date(c.summarized_until) < new Date(c.last_message_at!)).slice(0, 3);
  for (const c of due) await summarizeConversation(db, c.id);
}

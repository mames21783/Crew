import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { needsAppLanguage } from "./chat-view";
import { translateChat } from "./chat-translate";
import { spendCeilingReached } from "./safety";
import type { ChatMessage } from "./inbox";

type Lang = "es" | "en";

/** Only recent messages, and a few at a time: the screen refreshes itself and picks up the rest. */
const RECENT = 40;
const AT_ONCE = 5;
/** Screens refresh every few seconds; don't pay twice for a message that's still being translated or just failed. */
const RETRY_MS = 60_000;
const tried = new Map<string, number>();

/** Newest first: the customer's recent messages that still need a version in the app's language. */
export function missingAppLanguage(messages: ChatMessage[], appLang: Lang): ChatMessage[] {
  return messages.slice(-RECENT).filter((m) => needsAppLanguage(m, appLang)).reverse();
}

/** Translates them into the app's language and keeps the result, so each one is paid for once. Run it after the page is sent. */
export async function fillAppLanguage(db: SupabaseClient, businessId: string, missing: ChatMessage[], appLang: Lang) {
  const now = Date.now();
  for (const [id, at] of tried) if (now - at > RETRY_MS) tried.delete(id);
  const batch = missing.filter((m) => !tried.has(m.id)).slice(0, AT_ONCE);
  if (!batch.length) return;
  for (const m of batch) tried.set(m.id, now);
  if (await spendCeilingReached(businessId)) return;
  await Promise.all(batch.map(async (m) => {
    const tr = await translateChat(businessId, m.body, appLang, false);
    if (!tr?.text) return;
    const { error } = await db.from("messages").update({ translation: tr.text, translation_lang: appLang })
      .eq("id", m.id).eq("business_id", businessId).eq("translation", "");
    if (error) console.error("app language translation not saved", error.message);
  }));
}

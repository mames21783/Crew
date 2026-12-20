import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { brand } from "@/config/brand";
import { clean } from "@/lib/env";
import { siteOrigin } from "@/lib/origin";
import { adminClient } from "@/lib/supabase/admin";
import { sendWhatsApp } from "@/lib/whatsapp";
import { templateValue, waPhone } from "@/lib/whatsapp-rules";
import { CEILING_NOTE_PREFIX, LIFTED_NOTE_PREFIX, ceilingState, overSpendCeiling, tooManyNewChats } from "@/lib/safety-rules";

// The hidden safety ceiling (numbers in lib/safety-rules.ts). When a business passes it,
// AI, voice and WhatsApp pause on their own, right away, with no need for the founder to
// act. The founder gets a note in HQ (owners never see founder notes) and a WhatsApp,
// and can tap "Unpause" on that owner's HQ page, which lifts it for 24 hours.

const DAY = 24 * 3600 * 1000;
const founderWhatsapp = waPhone(clean(process.env.FOUNDER_WHATSAPP, "FOUNDER_WHATSAPP") || brand.contactPhone);

/** "paused", "lifted" or "ok" for this business, from the founder notes of the last 24 hours. */
export async function safetyState(db: SupabaseClient, businessId: string) {
  const since = new Date(Date.now() - DAY).toISOString();
  const { data } = await db.from("founder_notes").select("body, created_at")
    .eq("business_id", businessId).gte("created_at", since).limit(500);
  return ceilingState((data ?? []) as { body: string; created_at: string }[]);
}

/** Pause: one note in HQ and one WhatsApp to the founder a day per business. */
async function pause(db: SupabaseClient, businessId: string, what: string) {
  console.warn("safety ceiling reached", businessId, what);
  if ((await safetyState(db, businessId)) === "paused") return;
  const { error } = await db.from("founder_notes").insert({
    business_id: businessId,
    body: `${CEILING_NOTE_PREFIX}: ${what}. AI, voice and WhatsApp paused automatically for this owner. Check it isn't a bot or a stolen login, then tap Unpause in HQ if it's fine.`,
  });
  if (error) console.error("safety note failed", error.message);
  if (!founderWhatsapp) return;
  try {
    const { data: b } = await db.from("businesses").select("name").eq("id", businessId).maybeSingle();
    const origin = await siteOrigin().catch(() => "https://cuadrix.app");
    const values = {
      "1": templateValue(`Safety ceiling: ${b?.name ?? "an owner"}`, "Safety ceiling", 200),
      "2": "paused automatically",
      "3": templateValue(`${what}. Nothing else to do unless it's a real owner; then tap Unpause.`, what, 500),
      "4": `${origin}/founder/owners/${businessId}`,
    };
    let sent = await sendWhatsApp(founderWhatsapp, { template: "problem_report", lang: "en", values });
    if (!sent.ok && sent.problem === "template") {
      sent = await sendWhatsApp(founderWhatsapp, { text: `⚠️ ${values["1"]} — ${values["3"]}\n\n${values["4"]}` });
    }
    if (!sent.ok) console.error("safety WhatsApp failed", sent.problem);
  } catch (e) {
    console.error("safety WhatsApp failed", e);
  }
}

/** Never throws; if anything is missing it lets the request through. */
async function check(businessId: string, over: (db: SupabaseClient, since: string) => Promise<string | null>, db = adminClient()): Promise<boolean> {
  if (!db) return false;
  try {
    const state = await safetyState(db, businessId);
    if (state === "lifted") return false;
    if (state === "paused") return true;
    const what = await over(db, new Date(Date.now() - DAY).toISOString());
    if (!what) return false;
    await pause(db, businessId, what);
    return true;
  } catch (e) {
    console.error("safety check failed", e);
    return false;
  }
}

/** True when this business has cost Cuadrix $25+ in the last 24 hours (about 20x the heaviest real owner), or is paused. */
export function spendCeilingReached(businessId: string): Promise<boolean> {
  return check(businessId, async (db, since) => {
    const { data, error } = await db.from("usage_events").select("cost_micros")
      .eq("business_id", businessId).gte("created_at", since).limit(50_000);
    if (error || !data) return null;
    return overSpendCeiling(data.map((r) => r.cost_micros)) ? "over $25 of AI, voice and WhatsApp in 24 hours" : null;
  });
}

/** True when this would be one new WhatsApp chat too many today for this business, or it is paused. */
export function newChatCeilingReached(db: SupabaseClient, businessId: string, customerId: string): Promise<boolean> {
  return check(businessId, async (client, since) => {
    const { data: existing } = await client.from("conversations").select("id")
      .eq("business_id", businessId).eq("customer_id", customerId).maybeSingle();
    if (existing) return null;
    const { count, error } = await client.from("conversations").select("id", { count: "exact", head: true })
      .eq("business_id", businessId).gte("created_at", since);
    if (error) return null;
    return tooManyNewChats(count ?? 0) ? "50+ new WhatsApp chats in 24 hours" : null;
  }, db);
}

/** The founder's "Unpause": lifts the ceiling for this business for 24 hours. */
export async function liftCeiling(db: SupabaseClient, businessId: string) {
  const { error } = await db.from("founder_notes").insert({ business_id: businessId, body: `${LIFTED_NOTE_PREFIX} by the founder for 24 hours.` });
  if (error) console.error("liftCeiling failed", error.message);
}

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { EMAIL_COST } from "@/lib/costs";
import { isDemoBusiness } from "@/lib/demo-server";
import { emailConfigured, sendEmail } from "@/lib/email";
import { ownerEmail } from "@/lib/job-email";
import { OWNER_LINK } from "@/lib/next-path";
import { notifyBusiness } from "@/lib/push";
import { pushText, type PushEvent } from "@/lib/push-rules";
import { emailBody } from "@/lib/reminder-channels";
import { spendCeilingReached } from "@/lib/safety";
import { logUsage } from "@/lib/usage";

/**
 * Tells the owner right away that a customer answered or signed: a notification in the store
 * app, and an email, which works on every phone today. Home shows it too (home/SignedCards).
 * Never throws: the customer's signature is saved either way.
 */
export async function alertOwner(db: SupabaseClient, businessId: string, event: PushEvent, origin: string): Promise<void> {
  await Promise.all([
    notifyBusiness(businessId, event, db),
    emailOwner(db, businessId, event, origin).catch((e) => console.error("owner alert email failed", e)),
  ]);
}

async function emailOwner(db: SupabaseClient, businessId: string, event: PushEvent, origin: string) {
  if (!emailConfigured || (await isDemoBusiness(businessId)) || (await spendCeilingReached(businessId))) return;
  const [to, { data: business }] = await Promise.all([
    ownerEmail(db, businessId),
    db.from("businesses").select("name, owner_language, app_lang").eq("id", businessId).maybeSingle(),
  ]);
  if (!to || !business) return;
  // The language they last used the app in, else the one picked at sign-up.
  const lang = (business.app_lang || business.owner_language) === "en" ? "en" : "es";
  const words = pushText(event, lang);
  const link = `${origin}${words.url}?${OWNER_LINK}`;
  const sent = await sendEmail({
    to, fromName: business.name as string, subject: words.title,
    ...emailBody({ business: business.name as string, text: `${words.body} ${link}`, link, lang, canReply: false }),
  });
  if (sent.ok) await logUsage(businessId, "email", 1, Math.round(EMAIL_COST * 1_000_000));
}

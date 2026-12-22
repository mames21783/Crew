import "server-only";
import { brand } from "@/config/brand";
import { sendEmail } from "@/lib/email";
import { clean } from "@/lib/env";
import { adminClient } from "@/lib/supabase/admin";
import { sendWhatsApp } from "@/lib/whatsapp";
import { templateValue, waPhone } from "@/lib/whatsapp-rules";
import { errorFingerprint, isNoise } from "@/lib/health-rules";

// Crash catching, "last opened the app", and WhatsApp notices to Michael.

/** Michael's WhatsApp. FOUNDER_WHATSAPP in Vercel overrides it; otherwise the support phone shown in the app. */
export const founderWhatsapp = waPhone(clean(process.env.FOUNDER_WHATSAPP, "FOUNDER_WHATSAPP") || brand.contactPhone);

/** The live app's address for links in messages sent outside a visit (crons, server errors). */
export const LIVE_ORIGIN = "https://cuadrix.app";

/**
 * Vercel calls cron jobs on the single deployment's address (crew-abc123-....vercel.app),
 * which is behind Vercel's login, so on the live site links always use cuadrix.app,
 * never the address the request came in on. Previews and the local click-through
 * keep their own address so their links stay clickable there.
 */
export function publicOrigin(fallback?: string): string {
  const set = clean(process.env.SITE_URL, "SITE_URL");
  if (set) return set.replace(/\/+$/, "");
  if (process.env.VERCEL_ENV === "production") return LIVE_ORIGIN;
  return fallback || LIVE_ORIGIN;
}

/**
 * A WhatsApp notice to Michael: the approved template, or, until Meta
 * approves it, plain text (arrives only if he wrote to the number in the last 24 h).
 */
export async function sendFounderAlert(text: string, link: string): Promise<boolean> {
  if (!founderWhatsapp) return false;
  const values = { "1": templateValue(text, "-", 900), "2": link };
  let sent = await sendWhatsApp(founderWhatsapp, { template: "founder_alert", lang: "en", values });
  if (!sent.ok && sent.problem === "template") sent = await sendWhatsApp(founderWhatsapp, { text: `🛠️ ${values["1"]}\n\n${link}` });
  return sent.ok;
}

/** The same kind of notice by email, for the few things that must not depend on WhatsApp. */
export async function emailFounder(subject: string, text: string): Promise<boolean> {
  const html = `<p>${text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`;
  return (await sendEmail({ to: brand.contactEmail, fromName: "HQ", subject, html, text })).ok;
}

/** At most this many "new error" WhatsApps a day; the rest wait for the daily check. */
const ERROR_ALERTS_PER_DAY = 3;

export type AppError = {
  source: "phone" | "server";
  message: string;
  stack?: string;
  path?: string;
  digest?: string;
  device?: string;
  businessId?: string | null;
};

/** Counts one crash. A new kind of error also tells Michael on WhatsApp (a few a day at most). */
export async function logAppError(e: AppError, origin?: string): Promise<"saved" | "noise" | "off"> {
  const message = String(e.message ?? "").slice(0, 1000);
  const stack = String(e.stack ?? "").slice(0, 4000);
  if (isNoise(message, stack)) return "noise";
  const db = adminClient();
  if (!db) return "off";
  const fingerprint = errorFingerprint(e.source, message, stack);
  const { data: isNew, error } = await db.rpc("log_app_error", {
    p_fingerprint: fingerprint, p_source: e.source, p_message: message, p_stack: stack,
    p_path: String(e.path ?? "").slice(0, 500), p_digest: String(e.digest ?? "").slice(0, 100),
    p_device: String(e.device ?? "").slice(0, 200), p_business_id: e.businessId ?? null,
  });
  if (error) {
    // Before 0036 is run there's nowhere to keep it; don't make a fuss.
    if (error.code !== "PGRST202" && error.code !== "42883") console.error("log_app_error failed", error.message);
    return "off";
  }
  if (isNew === true) {
    const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { count } = await db.from("app_errors").select("id", { count: "exact", head: true }).gte("alerted_at", dayAgo);
    if ((count ?? 0) < ERROR_ALERTS_PER_DAY) {
      const where = e.path ? ` on ${e.path}` : "";
      const ok = await sendFounderAlert(`New app error (${e.source})${where}: ${message.slice(0, 300)}`, `${publicOrigin(origin)}/founder/errors`);
      if (ok) await db.from("app_errors").update({ alerted_at: new Date().toISOString() }).eq("fingerprint", fingerprint);
    }
  }
  return "saved";
}

/** Someone on this business opened the app. */
export async function markSeen(businessId: string) {
  const db = adminClient();
  if (!db) return;
  const { error } = await db.from("business_activity").upsert({ business_id: businessId, last_seen_at: new Date().toISOString() });
  if (error && error.code !== "42P01" && error.code !== "PGRST205") console.error("markSeen failed", error.message);
}

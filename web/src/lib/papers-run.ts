import "server-only";
import { OWNER_LINK } from "@/lib/next-path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isDemoBusiness } from "@/lib/demo-server";
import { sendWhatsApp } from "@/lib/whatsapp";
import { waPhone } from "@/lib/whatsapp-rules";
import { logUsage } from "@/lib/usage";
import { whatsappCostMicros } from "@/lib/costs";
import { formatDay } from "@/lib/dates";
import { todayIso } from "@/lib/schedule";
import { paperAlertStep } from "@/lib/papers";

/** "vence el 15 de enero" / "expired on January 15". */
export function expiryPhrase(expiresOn: string, step: 1 | 2 | 3, lang: "es" | "en"): string {
  const day = formatDay(expiresOn, lang, "long");
  if (lang === "es") return step === 3 ? `venció el ${day}` : `vence el ${day}`;
  return step === 3 ? `expired on ${day}` : `expires on ${day}`;
}

/**
 * Every morning: warns each owner on WhatsApp about papers expiring in 30 days,
 * in 7 days, or just expired. Each warning is claimed in reminder_log first, so
 * it goes out once. Demo businesses and owners with no phone are skipped.
 */
export async function runPaperworkAlerts(db: SupabaseClient, origin: string, now = new Date()) {
  const today = todayIso(now);
  const soon = new Date(Date.parse(`${today}T12:00:00Z`) + 31 * 86_400_000).toISOString().slice(0, 10);
  const { data: papers, error } = await db.from("business_papers").select("id, business_id, name, expires_on")
    .not("expires_on", "is", null).lte("expires_on", soon).limit(5000);
  if (error) return { ok: false as const, problem: "run 0026_paperwork.sql" };
  const result = { sent: 0, failed: 0 };
  const owners = new Map<string, { phone: string | null; first: string; lang: "es" | "en" } | null>();
  for (const p of papers ?? []) {
    const step = paperAlertStep(p.expires_on as string, today);
    if (!step) continue;
    const businessId = p.business_id as string;
    if (!owners.has(businessId)) {
      if (await isDemoBusiness(businessId)) owners.set(businessId, null);
      else {
        const { data: b } = await db.from("businesses").select("owner_name, phone, owner_language").eq("id", businessId).maybeSingle();
        owners.set(businessId, b ? { phone: waPhone(b.phone as string), first: String(b.owner_name ?? "").split(" ")[0] ?? "", lang: b.owner_language === "en" ? "en" : "es" } : null);
      }
    }
    const owner = owners.get(businessId);
    if (!owner?.phone) continue;
    // A newer warning makes the older ones moot: claim this step only.
    const { error: claimError } = await db.from("reminder_log").insert({ business_id: businessId, kind: "paperwork", ref_id: p.id, step });
    if (claimError) continue;
    const sent = await sendWhatsApp(owner.phone, {
      template: "owner_paperwork", lang: owner.lang,
      values: { "1": owner.first, "2": String(p.name), "3": expiryPhrase(p.expires_on as string, step, owner.lang), "4": `${origin}/papers?${OWNER_LINK}` },
    });
    // Not set up yet (no Twilio, template not approved): let tomorrow's run try again.
    if (!sent.ok && (sent.problem === "config" || sent.problem === "template")) await db.from("reminder_log").delete().eq("kind", "paperwork").eq("ref_id", p.id).eq("step", step);
    else await db.from("reminder_log").update({ ok: sent.ok, error: sent.ok ? "" : String(sent.problem) }).eq("kind", "paperwork").eq("ref_id", p.id).eq("step", step);
    if (sent.ok) {
      result.sent++;
      await logUsage(businessId, "whatsapp", 1, whatsappCostMicros(true));
    } else result.failed++;
  }
  return { ok: true as const, ...result };
}

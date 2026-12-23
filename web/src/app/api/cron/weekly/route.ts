import { NextResponse } from "next/server";
import { OWNER_LINK } from "@/lib/next-path";
import { adminClient } from "@/lib/supabase/admin";
import { cronAllowed } from "@/lib/cron";
import { isDemoBusiness } from "@/lib/demo-server";
import { publicOrigin } from "@/lib/health";
import { weekOf, weeklyValues, worthSending } from "@/lib/health-rules";
import { sendWhatsApp } from "@/lib/whatsapp";
import { waPhone } from "@/lib/whatsapp-rules";
import { logUsage } from "@/lib/usage";
import { whatsappCostMicros } from "@/lib/costs";

export const maxDuration = 300;

/**
 * Monday morning: each owner gets their week on WhatsApp (collected last week,
 * owed now, estimates waiting). Skipped when they turned it off in Ajustes,
 * have no phone, or have nothing to report. Never twice in one week.
 */
export async function GET(request: Request) {
  if (!cronAllowed(request)) return NextResponse.json({ ok: false }, { status: 401 });
  const db = adminClient();
  if (!db) return NextResponse.json({ ok: false, problem: "no admin key" }, { status: 503 });
  const week = weekOf();
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const origin = publicOrigin(new URL(request.url).origin);

  const [{ data: businesses }, prefs] = await Promise.all([
    db.from("businesses").select("id, owner_name, phone, owner_language").limit(5000),
    db.from("business_prefs").select("business_id, weekly_summary").limit(5000),
  ]);
  if (prefs.error) return NextResponse.json({ ok: false, problem: "run 0036_app_health.sql" }, { status: 503 });
  const off = new Set((prefs.data ?? []).filter((p) => p.weekly_summary === false).map((p) => p.business_id as string));

  const result = { sent: 0, skipped: 0, failed: 0 };
  for (const b of businesses ?? []) {
    const id = b.id as string;
    const phone = waPhone(b.phone as string);
    if (off.has(id) || !phone || (await isDemoBusiness(id))) { result.skipped++; continue; }
    // Claim this week first, so a retry never sends twice.
    const claim = await db.from("weekly_summaries").insert({ business_id: id, week_of: week, status: "sending" });
    if (claim.error) { result.skipped++; continue; }

    const [paid, open, waiting] = await Promise.all([
      db.from("invoices").select("total_cents").eq("business_id", id).eq("status", "paid").gte("paid_at", since).limit(2000),
      db.from("invoices").select("total_cents").eq("business_id", id).in("status", ["open", "processing"]).limit(2000),
      db.from("estimates").select("total_cents").eq("business_id", id).eq("status", "sent").limit(2000),
    ]);
    const sum = (rows: { total_cents: number }[] | null) => (rows ?? []).reduce((s, r) => s + Number(r.total_cents), 0);
    const numbers = {
      collectedCents: sum(paid.data), owedCents: sum(open.data),
      waitingCount: (waiting.data ?? []).length, waitingCents: sum(waiting.data),
    };
    if (!worthSending(numbers)) {
      await db.from("weekly_summaries").update({ status: "nothing" }).eq("business_id", id).eq("week_of", week);
      result.skipped++;
      continue;
    }
    const lang = b.owner_language === "en" ? "en" : "es";
    const firstName = String(b.owner_name ?? "").split(" ")[0] ?? "";
    const sent = await sendWhatsApp(phone, { template: "owner_weekly", lang, values: weeklyValues(lang, firstName, numbers, `${origin}/report?${OWNER_LINK}`) });
    await db.from("weekly_summaries").update({ status: sent.ok ? "sent" : `failed: ${sent.problem}` }).eq("business_id", id).eq("week_of", week);
    if (sent.ok) {
      result.sent++;
      await logUsage(id, "whatsapp", 1, whatsappCostMicros(true));
    } else {
      result.failed++;
    }
  }
  return NextResponse.json({ ok: true, week, ...result });
}

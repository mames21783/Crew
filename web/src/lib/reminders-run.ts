import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dueFollowups, type FollowupSource } from "@/lib/followups";
import { planAppointmentReminders, planFollowupReminders, type PlannedReminder, type ReminderSettings, type TomorrowJob } from "@/lib/auto-reminders";
import { sendFromOwner } from "@/lib/inbox";
import { isDemoBusiness } from "@/lib/demo-server";
import { addDays, formatTime, todayIso } from "@/lib/schedule";

const FOLLOWUP_FIELDS = "id, number, title, total_cents, public_token, sent_at, viewed_at, created_at, followup_at, customers (id, name, phone, email, language)";

async function followupSources(db: SupabaseClient, businessId: string, table: "estimates" | "invoices", status: string, extra: string) {
  const { data, error } = await db.from(table).select(`${FOLLOWUP_FIELDS}${extra}`).eq("business_id", businessId).eq("status", status).limit(300);
  if (error) throw error;
  return ((data ?? []) as unknown as Record<string, unknown>[]).map((row) => ({
    ...row,
    customers: (Array.isArray(row.customers) ? row.customers[0] : row.customers) ?? null,
    total_cents: Number(row.total_cents),
    followup_at: (row.followup_at as string | null) ?? null,
  })) as FollowupSource[];
}

/** The reminders one business would send this morning (also used to preview them in Ajustes). */
export async function planForBusiness(db: SupabaseClient, businessId: string, settings: ReminderSettings, lang: "es" | "en", origin: string, now = new Date()): Promise<PlannedReminder[]> {
  const [estimates, invoices, { data: log }] = await Promise.all([
    settings.estimates ? followupSources(db, businessId, "estimates", "sent", ", valid_until") : [],
    settings.invoices ? followupSources(db, businessId, "invoices", "open", "") : [],
    db.from("reminder_log").select("kind, ref_id").eq("business_id", businessId),
  ]);
  const sent: Record<string, number> = {};
  for (const l of log ?? []) sent[l.ref_id as string] = (sent[l.ref_id as string] ?? 0) + 1;
  const plan = planFollowupReminders(dueFollowups(estimates, invoices, now), sent, settings, lang, origin);
  if (settings.appointments) {
    const tomorrow = addDays(todayIso(now), 1);
    const { data: jobs } = await db.from("jobs").select("id, title, start_time, day, status, customers (id, name, phone)")
      .eq("business_id", businessId).eq("day", tomorrow).eq("status", "scheduled");
    const list = ((jobs ?? []) as unknown as (TomorrowJob & { customers: TomorrowJob["customer"] | TomorrowJob["customer"][] })[])
      .map((j) => ({ ...j, customer: Array.isArray(j.customers) ? j.customers[0] ?? null : j.customers }));
    const already = new Set(Object.keys(sent));
    plan.push(...planAppointmentReminders(list, tomorrow, already, settings, lang, (t) => formatTime(t, lang)));
  }
  return plan;
}

/**
 * Every morning: sends each business's due reminders from the Cuadrix WhatsApp
 * number. A reminder is first written to reminder_log (unique per step), so two
 * runs at once can never send the same one twice. Demo businesses are skipped.
 */
export async function runReminders(db: SupabaseClient, origin: string, now = new Date()) {
  const { data: rows, error } = await db.from("reminder_settings").select("business_id, estimates, invoices, appointments")
    .or("estimates.eq.true,invoices.eq.true,appointments.eq.true");
  if (error) return { ok: false as const, problem: "run 0024_auto_reminders.sql" };
  let sent = 0;
  let failed = 0;
  for (const row of rows ?? []) {
    const businessId = row.business_id as string;
    if (await isDemoBusiness(businessId)) continue;
    const [{ data: business }, { data: owner }] = await Promise.all([
      db.from("businesses").select("id, name, owner_language").eq("id", businessId).maybeSingle(),
      db.from("business_members").select("user_id").eq("business_id", businessId).eq("role", "owner").limit(1).maybeSingle(),
    ]);
    if (!business || !owner) continue;
    const lang = business.owner_language === "en" ? "en" : "es";
    let plan: PlannedReminder[];
    try {
      plan = await planForBusiness(db, businessId, row as ReminderSettings, lang, origin, now);
    } catch (e) {
      console.error("reminders plan failed", businessId, e);
      continue;
    }
    for (const r of plan) {
      const { error: claimError } = await db.from("reminder_log").insert({ business_id: businessId, kind: r.kind, ref_id: r.refId, step: r.step });
      if (claimError) continue; // already sent (or being sent) by another run
      const { data: customer } = await db.from("customers").select("id, name, phone, language").eq("id", r.customerId).maybeSingle();
      const outcome = customer
        ? await sendFromOwner(db, {
          business: { id: business.id, name: business.name, owner_language: lang }, customer: { ...customer, language: customer.language === "es" ? "es" : "en" },
          userId: owner.user_id, origin, demo: false, message: { kind: "text", text: r.text },
        }).catch((e) => { console.error("reminder send failed", e); return { ok: false as const, problem: "other" as const }; })
        : { ok: false as const, problem: "nophone" as const };
      await db.from("reminder_log").update({ ok: outcome.ok, error: outcome.ok ? "" : outcome.problem })
        .eq("kind", r.kind).eq("ref_id", r.refId).eq("step", r.step);
      if (outcome.ok) {
        sent += 1;
        if (r.kind !== "appointment") await db.from(r.kind === "estimate" ? "estimates" : "invoices").update({ followup_at: now.toISOString() }).eq("id", r.refId);
      } else failed += 1;
    }
  }
  return { ok: true as const, sent, failed };
}

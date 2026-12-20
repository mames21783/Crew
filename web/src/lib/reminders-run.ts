import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dueFollowups, type FollowupSource } from "@/lib/followups";
import { planAppointmentReminders, planFollowupReminders, planReviewRequests, REVIEW_WINDOW_DAYS, type PlannedReminder, type ReviewMoment, type ReminderSettings, type TomorrowJob } from "@/lib/auto-reminders";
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

const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);

/** Jobs finished and invoices paid in the last two weeks, oldest first. */
async function reviewMoments(db: SupabaseClient, businessId: string, now: Date): Promise<ReviewMoment[]> {
  const since = new Date(now.getTime() - REVIEW_WINDOW_DAYS * 86400_000).toISOString();
  const [{ data: jobs }, { data: invoices }] = await Promise.all([
    db.from("jobs").select("finished_at, customers (id, name, phone)").eq("business_id", businessId).eq("status", "done").gte("finished_at", since).limit(200),
    db.from("invoices").select("paid_at, customers (id, name, phone)").eq("business_id", businessId).eq("status", "paid").gte("paid_at", since).limit(200),
  ]);
  type Row = { customers: ReviewMoment["customer"] | ReviewMoment["customer"][] };
  return [
    ...((jobs ?? []) as unknown as (Row & { finished_at: string })[]).map((j) => ({ at: j.finished_at, customer: one(j.customers) })),
    ...((invoices ?? []) as unknown as (Row & { paid_at: string })[]).map((i) => ({ at: i.paid_at, customer: one(i.customers) })),
  ].sort((a, b) => a.at.localeCompare(b.at));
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
  if (settings.reviews && settings.review_link) {
    const asked = new Set((log ?? []).filter((l) => l.kind === "review").map((l) => l.ref_id as string));
    plan.push(...planReviewRequests(await reviewMoments(db, businessId, now), asked, settings, lang, now));
  }
  return plan;
}

/**
 * Every morning: sends each business's due reminders from the Cuadrix WhatsApp
 * number. A reminder is first written to reminder_log (unique per step), so two
 * runs at once can never send the same one twice. Demo businesses are skipped.
 */
export async function runReminders(db: SupabaseClient, origin: string, now = new Date()) {
  // "*" so this keeps working (without reviews) before 0025 has run.
  const { data: all, error } = await db.from("reminder_settings").select("*");
  const rows = (all ?? []).filter((r) => r.estimates || r.invoices || r.appointments || r.reviews);
  if (error) return { ok: false as const, problem: "run 0024_auto_reminders.sql" };
  let sent = 0;
  let failed = 0;
  for (const row of rows) {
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
        if (r.kind === "estimate" || r.kind === "invoice") await db.from(r.kind === "estimate" ? "estimates" : "invoices").update({ followup_at: now.toISOString() }).eq("id", r.refId);
      } else failed += 1;
    }
  }
  return { ok: true as const, sent, failed };
}

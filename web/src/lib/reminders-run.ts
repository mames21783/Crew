import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dueFollowups, type FollowupSource } from "@/lib/followups";
import { insideTemplate, planAppointmentReminders, planFollowupReminders, planReviewRequests, REVIEW_WINDOW_DAYS, type PlannedReminder, type ReviewMoment, type ReminderSettings, type TomorrowJob } from "@/lib/auto-reminders";
import { ensureConversation, sendFromOwner } from "@/lib/inbox";
import { channelChoice, emailBody, emailSubject, goodEmail, plannedChannels, smsBody, textInstead, type Channel } from "@/lib/reminder-channels";
import { translateChat } from "@/lib/chat-translate";
import { sendEmail } from "@/lib/email";
import { sendSms } from "@/lib/whatsapp";
import { textablePhone } from "@/lib/sms-consent";
import { waPhone } from "@/lib/whatsapp-rules";
import { logUsage } from "@/lib/usage";
import { EMAIL_COST, smsCostMicros } from "@/lib/costs";
import { spendCeilingReached } from "@/lib/safety";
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
    db.from("jobs").select("finished_at, customers (id, name, phone, email)").eq("business_id", businessId).eq("status", "done").gte("finished_at", since).limit(200),
    db.from("invoices").select("paid_at, customers (id, name, phone, email)").eq("business_id", businessId).eq("status", "paid").gte("paid_at", since).limit(200),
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
    const { data: jobs } = await db.from("jobs").select("id, title, start_time, day, status, customers (id, name, phone, email)")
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

type Customer = { id: string; name: string; phone: string; email: string; language: "es" | "en" };
type Outcome = { sent: Channel[]; failed: string[] };

/** What the customer reads, in their language (the inbox does this itself for WhatsApp). */
async function inCustomerLanguage(businessId: string, text: string, lang: "es" | "en", ownerLang: "es" | "en") {
  if (lang === ownerLang) return text;
  const tr = await translateChat(businessId, text, lang, true).catch(() => null);
  return tr?.text || text;
}

/** A reminder that went by text shows in Mensajes too, and the customer's answer comes back there. */
async function keepInChat(db: SupabaseClient, businessId: string, customer: Customer, userId: string, ownerWords: string, customerWords: string, ownerLang: "es" | "en", sid: string) {
  const conv = await ensureConversation(db, businessId, customer, waPhone(customer.phone)!);
  const now = new Date().toISOString();
  await db.from("messages").insert({
    business_id: businessId, conversation_id: conv.id, direction: "out", kind: "text", channel: "sms", status: "sent", sent_by: userId,
    body: ownerWords, body_lang: ownerLang, translation: customerWords === ownerWords ? "" : customerWords, translation_lang: customer.language,
    twilio_sid: sid || null,
  });
  await db.from("conversations").update({ channel: "sms", last_outbound_at: now, last_message_at: now, preview: ownerWords.slice(0, 300) }).eq("id", conv.id);
}

/**
 * One reminder, by every channel the owner chose: WhatsApp first (a text message
 * instead if WhatsApp can't reach the person and texts are allowed, or when
 * WhatsApp is off), and email too when the customer has one.
 */
async function deliver(db: SupabaseClient, v: {
  r: PlannedReminder; settings: ReminderSettings; customer: Customer; business: { id: string; name: string };
  ownerLang: "es" | "en"; userId: string; replyTo: string | null; origin: string;
}): Promise<Outcome> {
  const { r, settings, customer, business, ownerLang } = v;
  const out: Outcome = { sent: [], failed: [] };
  const via = plannedChannels(settings, customer);
  const callback = v.origin.startsWith("https://") ? `${v.origin}/api/twilio/status` : undefined;
  let reads: string | null = null;
  const customerText = async () => (reads ??= await inCustomerLanguage(business.id, r.text, customer.language, ownerLang));

  const text = async () => {
    if (!waPhone(customer.phone)) return out.failed.push("sms:nophone");
    // Carriers only allow texts to people who said yes (on their estimate or invoice page, or by texting us).
    const phone = await textablePhone(db, business.id, customer.id);
    if (!phone) return out.failed.push("sms:noconsent");
    if (await spendCeilingReached(business.id)) return out.failed.push("sms:other");
    const words = await customerText();
    const body = smsBody(business.name, words, customer.language);
    const res = await sendSms(phone, body, callback);
    if (res.ok) {
      out.sent.push("sms");
      await logUsage(business.id, "sms", 1, smsCostMicros(body));
      await keepInChat(db, business.id, customer, v.userId, r.text, words, ownerLang, res.sid).catch((e) => console.error("reminder chat copy failed", e));
    } else out.failed.push(`sms:${res.problem}`);
  };

  if (via.includes("whatsapp")) {
    const res = await sendFromOwner(db, {
      business: { id: business.id, name: business.name, owner_language: ownerLang }, customer,
      userId: v.userId, origin: v.origin, demo: false, message: { kind: "text", text: r.text, inTemplate: insideTemplate(r.text, customer.name) },
    }).catch((e) => { console.error("reminder send failed", e); return { ok: false as const, problem: "other" as const }; });
    if (res.ok) out.sent.push("whatsapp");
    else {
      out.failed.push(`whatsapp:${res.problem}`);
      if (textInstead(settings, res.problem)) await text();
    }
  } else if (via.includes("sms")) await text();

  const to = goodEmail(customer.email);
  if (via.includes("email") && to) {
    if (await spendCeilingReached(business.id)) out.failed.push("email:other");
    else {
      const words = await customerText();
      const body = emailBody({ business: business.name, text: words, link: r.link, lang: customer.language, canReply: Boolean(v.replyTo) });
      const res = await sendEmail({ to, fromName: business.name, replyTo: v.replyTo, subject: emailSubject(r.kind, business.name, customer.language, r.number), ...body });
      if (res.ok) {
        out.sent.push("email");
        await logUsage(business.id, "email", 1, Math.round(EMAIL_COST * 1_000_000));
      } else out.failed.push(`email:${res.problem}`);
    }
  }
  return out;
}

/**
 * Every morning: sends each business's due reminders by WhatsApp, text message
 * and/or email, as the owner chose. A reminder is first written to reminder_log
 * (unique per step), so two runs at once can never send the same one twice.
 * Demo businesses are skipped.
 */
export async function runReminders(db: SupabaseClient, origin: string, now = new Date()) {
  // "*" so this keeps working (without reviews or channels) before 0025/0052 have run.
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
    const settings = row as ReminderSettings;
    let plan: PlannedReminder[];
    try {
      plan = await planForBusiness(db, businessId, settings, lang, origin, now);
    } catch (e) {
      console.error("reminders plan failed", businessId, e);
      continue;
    }
    // Customers who answer an email reach the owner's own inbox.
    let replyTo: string | null = null;
    if (plan.length && channelChoice(settings).email) {
      const { data: u } = await db.auth.admin.getUserById(owner.user_id as string).catch(() => ({ data: null }));
      replyTo = goodEmail(u?.user?.email);
    }
    for (const r of plan) {
      const { error: claimError } = await db.from("reminder_log").insert({ business_id: businessId, kind: r.kind, ref_id: r.refId, step: r.step });
      if (claimError) continue; // already sent (or being sent) by another run
      const { data: c } = await db.from("customers").select("id, name, phone, email, language").eq("id", r.customerId).maybeSingle();
      const outcome: Outcome = c
        ? await deliver(db, {
          r, settings, business: { id: business.id, name: business.name }, ownerLang: lang, userId: owner.user_id as string, replyTo, origin,
          customer: { id: c.id, name: c.name, phone: c.phone ?? "", email: c.email ?? "", language: c.language === "es" ? "es" : "en" },
        }).catch((e) => { console.error("reminder failed", e); return { sent: [], failed: ["other"] }; })
        : { sent: [], failed: ["nocustomer"] };
      const ok = outcome.sent.length > 0;
      // "channels" arrives with 0052; before that, write the old columns only.
      const update = { ok, error: outcome.failed.join(", ").slice(0, 300), channels: outcome.sent.join(",") };
      const { error: logError } = await db.from("reminder_log").update(update).eq("kind", r.kind).eq("ref_id", r.refId).eq("step", r.step);
      if (logError) await db.from("reminder_log").update({ ok, error: update.error }).eq("kind", r.kind).eq("ref_id", r.refId).eq("step", r.step);
      if (ok) {
        sent += 1;
        if (r.kind === "estimate" || r.kind === "invoice") await db.from(r.kind === "estimate" ? "estimates" : "invoices").update({ followup_at: now.toISOString() }).eq("id", r.refId);
      } else failed += 1;
    }
  }
  return { ok: true as const, sent, failed };
}

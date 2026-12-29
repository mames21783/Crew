import "server-only";
import { removeFolder } from "@/lib/account-deletion";
import { LOGO_BUCKET } from "@/lib/branding";
import { CHAT_MEDIA_BUCKET } from "@/lib/inbox";
import { PLANS } from "@/config/plans";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getViewer } from "@/lib/data";
import { adminClient } from "@/lib/supabase/admin";
import { cuadrixFee, stripeFee } from "@/lib/fees";
import { DEMO_AI_LIMIT, DEMO_DAYS, isDemoEmail } from "@/lib/demo";
import { DEMO_CHATS, DEMO_CREW, DEMO_CUSTOMERS, DEMO_ESTIMATES, DEMO_EXPENSES, DEMO_INVOICES, DEMO_JOBS, DEMO_NOTES, demoTexts, fitDays, lineTotal } from "@/lib/demo-seed";
import { waPhone } from "@/lib/whatsapp-rules";
import { spendCeilingReached } from "@/lib/safety";
import { addDays, todayIso } from "@/lib/schedule";
import { nyToIso } from "@/lib/hours";
import { isLinkToken } from "@/lib/link-token";

const DAY = 24 * 3600 * 1000;

/** True when the signed-in person is using a demo login. */
export async function isDemoViewer(): Promise<boolean> {
  const viewer = await getViewer();
  return isDemoEmail(viewer.email);
}

const demoBusinessCache = new Map<string, boolean>();

/** True when a business belongs to a demo login. Used on the customer's pages, where nobody is signed in. */
export async function isDemoBusiness(businessId: string): Promise<boolean> {
  if (demoBusinessCache.has(businessId)) return demoBusinessCache.get(businessId)!;
  const db = adminClient();
  if (!db) return false;
  const { data } = await db.from("business_members").select("user_id").eq("business_id", businessId).eq("role", "owner").limit(1).maybeSingle();
  if (!data?.user_id) return false;
  const { data: user } = await db.auth.admin.getUserById(data.user_id);
  const demo = isDemoEmail(user?.user?.email);
  demoBusinessCache.set(businessId, demo);
  return demo;
}

/**
 * True when AI and voice should pause for this business: a demo that used up its
 * allowance, or any business past the hidden safety ceiling (lib/safety-rules.ts).
 */
export async function aiLimitReached(businessId: string): Promise<boolean> {
  if (!(await isDemoViewer())) return spendCeilingReached(businessId);
  const db = adminClient();
  if (!db) return true;
  const { count } = await db.from("usage_events").select("id", { count: "exact", head: true })
    .eq("business_id", businessId).in("kind", ["ai_draft", "voice"]);
  return (count ?? 0) >= DEMO_AI_LIMIT;
}

/** Fills a new demo business with sample customers, estimates, invoices, payments and notes. */
export async function seedDemoBusiness(db: SupabaseClient, businessId: string, now = new Date()) {
  const at = (days: number) => new Date(now.getTime() - days * DAY).toISOString();
  const customerIds = new Map<string, string>();
  for (const c of DEMO_CUSTOMERS) {
    const { data, error } = await db.from("customers").insert({
      business_id: businessId, name: c.name, phone: c.phone, email: c.email, address: c.address,
      language: c.language, source: c.source, created_at: at(fitDays(c.sinceDays, now)),
    }).select("id").single();
    if (error) throw error;
    customerIds.set(c.key, data.id);
  }

  const estimates = new Map<string, { id: string; total: number; customer: string; title: string }>();
  // Oldest first, so estimate numbers go up with time.
  for (const e of [...DEMO_ESTIMATES].sort((a, b) => b.sentDays - a.sentDays)) {
    const total = lineTotal(e.lines);
    const sentDays = e.status === "sent" ? e.sentDays : fitDays(e.sentDays, now);
    const answered = e.answeredDays == null ? null : at(Math.min(sentDays, fitDays(e.answeredDays, now)));
    const customerId = customerIds.get(e.customer)!;
    const sent = at(sentDays);
    const { data, error } = await db.from("estimates").insert({
      business_id: businessId, customer_id: customerId, title: e.title, message: e.message,
      subtotal_cents: total, total_cents: total, status: e.status,
      valid_until: new Date(new Date(sent).getTime() + 30 * DAY).toISOString().slice(0, 10),
      sent_at: sent, viewed_at: e.viewed ? (answered ?? at(Math.max(0, sentDays - 1))) : null,
      responded_at: answered, responder_name: answered ? DEMO_CUSTOMERS.find((c) => c.key === e.customer)!.name : "",
      created_at: sent,
    }).select("id").single();
    if (error) throw error;
    estimates.set(e.key, { id: data.id, total, customer: customerId, title: e.title });
    const { error: itemsError } = await db.from("estimate_items").insert(e.lines.map((l, i) => ({
      estimate_id: data.id, business_id: businessId, position: i, kind: l.kind,
      description: l.es, description_customer: l.en, quantity: l.qty, unit_price_cents: l.cents,
    })));
    if (itemsError) throw itemsError;
    // Both languages, so the demo switches with ES/EN. Extra: a demo still opens without it.
    const { error: textsError } = await db.from("estimate_texts").insert({
      estimate_id: data.id, business_id: businessId, texts: demoTexts(e, DEMO_CUSTOMERS.find((c) => c.key === e.customer)!.language),
    });
    if (textsError) console.error("demo texts failed", textsError.message);
  }

  for (const inv of [...DEMO_INVOICES].sort((a, b) => b.createdDays - a.createdDays)) {
    const est = estimates.get(inv.estimate)!;
    const source = DEMO_ESTIMATES.find((e) => e.key === inv.estimate)!;
    const total = inv.kind === "deposit" ? inv.depositCents! : est.total;
    const created = at(inv.paid ? fitDays(inv.createdDays, now) : inv.createdDays);
    const paidAt = inv.paid ? at(Math.min(fitDays(inv.createdDays, now), fitDays(inv.paid.days, now))) : null;
    const online = inv.paid && (inv.paid.method === "card" || inv.paid.method === "bank") ? inv.paid.method : null;
    const { data, error } = await db.from("invoices").insert({
      business_id: businessId, customer_id: est.customer, estimate_id: est.id, kind: inv.kind,
      deposit_cents: inv.kind === "deposit" ? total : 0, title: est.title,
      subtotal_cents: total, total_cents: total, status: inv.paid ? "paid" : "open",
      sent_at: created, viewed_at: created, paid_at: paidAt, paid_method: inv.paid?.method ?? null,
      stripe_fee_cents: online ? stripeFee(total, online) : null,
      platform_fee_cents: online ? cuadrixFee(total, online) : 0,
      created_at: created,
    }).select("id").single();
    if (error) throw error;
    const lines = inv.kind === "deposit"
      ? [{ kind: "other", description: "Depósito", description_customer: "Deposit", quantity: 1, unit_price_cents: total }]
      : source.lines.map((l) => ({ kind: l.kind, description: l.es, description_customer: l.en, quantity: l.qty, unit_price_cents: l.cents }));
    const { error: itemsError } = await db.from("invoice_items").insert(lines.map((l, i) => ({
      ...l, invoice_id: data.id, business_id: businessId, position: i,
    })));
    if (itemsError) throw itemsError;
  }

  // Bank connected and on the Solo plan, so the demo shows paying through the app like a set-up owner.
  const { error: payError } = await db.from("business_payments").insert({
    business_id: businessId, stripe_account_id: `acct_demo_${businessId.replace(/-/g, "").slice(0, 16)}`,
    charges_enabled: true, bank_enabled: true, details_submitted: true,
  });
  if (payError) console.error("demo payments setup failed", payError.message);
  const { error: planError } = await db.from("subscriptions").upsert({
    business_id: businessId, plan: "solo", status: "active", price_cents: PLANS.solo.priceCents,
    started_at: at(30), current_period_end: new Date(now.getTime() + 14 * DAY).toISOString(),
  }, { onConflict: "business_id" });
  if (planError) console.error("demo plan failed", planError.message);

  if (DEMO_NOTES.length) {
    const { error } = await db.from("customer_notes").insert(DEMO_NOTES.map((n) => ({
      business_id: businessId, customer_id: customerIds.get(n.customer)!, body: n.body, created_at: at(n.days),
    })));
    if (error) console.error("demo notes failed", error.message);
  }

  // Automatic reminders switched on, so Ajustes shows what would go out (the morning run skips demos). Extra.
  const { error: remindError } = await db.from("reminder_settings").insert({ business_id: businessId, estimates: true, invoices: true, appointments: true, reviews: true, review_link: "https://g.page/r/cuadrix-demo/review" });
  if (remindError) console.error("demo reminders failed", remindError.message);

  // Paperwork (0026): one insurance expiring soon, so Home and Papeles show the warning. Extra.
  const inDays = (d: number) => new Date(now.getTime() + d * DAY).toISOString().slice(0, 10);
  const { error: papersError } = await db.from("business_papers").insert([
    { business_id: businessId, kind: "insurance", name: "Seguro de responsabilidad general", number: "GL-448120", expires_on: inDays(18) },
    { business_id: businessId, kind: "workers_comp", name: "Workers' comp (o exención CE-200)", number: "", expires_on: inDays(210) },
    { business_id: businessId, kind: "license", name: "Licencia de Home Improvement del condado", number: "WC-31877-H", expires_on: inDays(320) },
    { business_id: businessId, kind: "certification", name: "Certificado EPA RRP (pintura con plomo)", number: "", expires_on: inDays(900) },
  ]);
  if (papersError) console.error("demo papers failed", papersError.message);

  // The crew and the job calendar. Extra: a demo still opens if 0021 isn't run yet.
  await seedDemoJobs(db, businessId, customerIds, estimates, now).catch((e) => console.error("demo jobs failed", e?.message ?? e));

  // Translated WhatsApp chats. Extra: a demo still opens if 0016 isn't run yet.
  for (const chat of DEMO_CHATS) {
    const customer = DEMO_CUSTOMERS.find((c) => c.key === chat.customer)!;
    const ago = (m: number) => new Date(now.getTime() - m * 60 * 1000).toISOString();
    const last = chat.messages[chat.messages.length - 1];
    const lastIn = [...chat.messages].reverse().find((m) => m.dir === "in");
    const lastOut = [...chat.messages].reverse().find((m) => m.dir === "out");
    const { data: conv, error } = await db.from("conversations").insert({
      business_id: businessId, customer_id: customerIds.get(chat.customer)!, phone: waPhone(customer.phone) ?? "",
      preview: last.es, unread: chat.unread, last_message_at: ago(last.minutes),
      last_inbound_at: lastIn ? ago(lastIn.minutes) : null, last_outbound_at: lastOut ? ago(lastOut.minutes) : null,
    }).select("id").single();
    if (error) {
      console.error("demo chats failed", error.message);
      break;
    }
    await db.from("messages").insert(chat.messages.map((m) => m.dir === "out"
      ? { business_id: businessId, conversation_id: conv.id, direction: "out", body: m.es, body_lang: "es", translation: m.en, translation_lang: "en", status: m.status ?? "read", created_at: ago(m.minutes) }
      : { business_id: businessId, conversation_id: conv.id, direction: "in", body: m.en, body_lang: "en", translation: m.es, translation_lang: "es", status: "received", created_at: ago(m.minutes) }));
  }
}

async function seedDemoJobs(
  db: SupabaseClient, businessId: string, customerIds: Map<string, string>,
  estimates: Map<string, { id: string; total: number }>, now: Date,
) {
  const crewIds = new Map<string, string>();
  for (const c of DEMO_CREW) {
    const { data, error } = await db.from("crew_members").insert({
      business_id: businessId, name: c.name, phone: c.phone, role: c.role, hourly_cents: c.hourlyCents,
      ...(c.dayCents ? { pay_type: "daily", day_cents: c.dayCents } : {}),
    }).select("id").single();
    if (error) throw error;
    crewIds.set(c.key, data.id);
  }
  const today = todayIso(now);
  for (const j of DEMO_JOBS) {
    const day = addDays(today, j.day);
    const est = j.estimate ? estimates.get(j.estimate) : undefined;
    const startedAt = j.status === "scheduled" ? null : new Date(`${day}T13:00:00Z`).toISOString();
    const { data, error } = await db.from("jobs").insert({
      business_id: businessId, customer_id: customerIds.get(j.customer) ?? null, estimate_id: est?.id ?? null,
      title: j.title, address: DEMO_CUSTOMERS.find((c) => c.key === j.customer)?.address ?? "",
      day, start_time: j.start, days: j.days, notes: j.notes ?? "", status: j.status, quoted_cents: est?.total ?? 0,
      started_at: startedAt, finished_at: j.status === "done" ? new Date(`${addDays(day, j.days - 1)}T21:00:00Z`).toISOString() : null,
    }).select("id").single();
    if (error) throw error;
    if (j.crew.length) {
      const { error: crewError } = await db.from("job_crew").insert(j.crew.map((k) => ({ job_id: data.id, crew_member_id: crewIds.get(k)!, business_id: businessId })));
      if (crewError) throw crewError;
    }
    // Receipts on the job (0023). Extra.
    const receipts = DEMO_EXPENSES.filter((x) => x.job === j.key).map((x) => ({
      business_id: businessId, job_id: data.id, vendor: x.vendor, category: x.category,
      amount_cents: Math.round(x.dollars * 100), spent_on: addDays(day, x.dayOffset),
    }));
    if (receipts.length) {
      const { error: expenseError } = await db.from("expenses").insert(receipts);
      if (expenseError) console.error("demo expenses failed", expenseError.message);
    }
    // Time clock (0022): full days on past job days, and today's crew clocked in since the morning.
    if (j.status === "scheduled" || !j.crew.length) continue;
    const shifts: Record<string, unknown>[] = [];
    for (let d = 0; d < j.days; d++) {
      const date = addDays(day, d);
      if (date > today) break;
      for (const [i, k] of j.crew.entries()) {
        const clockIn = nyToIso(date, i ? "08:05" : "07:55");
        const isToday = date === today;
        if (isToday && new Date(clockIn) > now) continue;
        shifts.push({
          business_id: businessId, crew_member_id: crewIds.get(k)!, job_id: data.id, clock_in: clockIn,
          clock_out: isToday ? null : nyToIso(date, i ? "16:30" : "16:40"),
          in_lat: 40.989 + i * 0.0001, in_lng: -73.808, in_accuracy: 12, source: "self",
        });
      }
    }
    if (shifts.length) {
      const { error: clockError } = await db.from("time_entries").insert(shifts);
      if (clockError) console.error("demo time clock failed", clockError.message);
    }
  }
}

/**
 * Deletes demo businesses and logins older than DEMO_DAYS. Best effort: never stops a new demo.
 * Returns how many demos were started in the last hour, to stop someone making thousands.
 */
export async function cleanupOldDemos(db: SupabaseClient): Promise<number> {
  let lastHour = 0;
  try {
    const cutoff = Date.now() - DEMO_DAYS * DAY;
    const hourAgo = Date.now() - 3600 * 1000;
    const old: string[] = [];
    for (let page = 1; page <= 10; page++) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      for (const u of data.users) {
        if (!isDemoEmail(u.email)) continue;
        const created = new Date(u.created_at).getTime();
        if (created < cutoff) old.push(u.id);
        if (created > hourAgo) lastHour += 1;
      }
      if (data.users.length < 1000) break;
    }
    for (const userId of old.slice(0, 50)) await deleteDemoUser(db, userId);
  } catch (error) {
    console.error("cleanupOldDemos failed", error);
  }
  return lastHour;
}

/** Removes one demo login and everything in its business. */
export async function deleteDemoUser(db: SupabaseClient, userId: string) {
  const { data: user } = await db.auth.admin.getUserById(userId);
  if (!isDemoEmail(user?.user?.email)) return; // never touch a real owner
  const { data: members } = await db.from("business_members").select("business_id").eq("user_id", userId);
  for (const { business_id } of members ?? []) {
    // Invoices and estimates first: customers can't be deleted while they still point at them.
    await db.from("invoices").delete().eq("business_id", business_id);
    await db.from("estimates").delete().eq("business_id", business_id);
    // A logo tried out in the demo goes too.
    const { data: logos } = await db.storage.from(LOGO_BUCKET).list(business_id);
    if (logos?.length) await db.storage.from(LOGO_BUCKET).remove(logos.map((f) => `${business_id}/${f.name}`));
    // So do the recordings made when someone tapped Listen on its estimates.
    await removeFolder(db, CHAT_MEDIA_BUCKET, business_id).catch(() => {});
    await db.from("businesses").delete().eq("id", business_id);
    demoBusinessCache.delete(business_id);
  }
  await db.auth.admin.deleteUser(userId);
}

/** True when the estimate or invoice behind a customer's link belongs to a demo business. */
export async function isDemoToken(table: "estimates" | "invoices", token: string): Promise<boolean> {
  const db = adminClient();
  if (!db || !isLinkToken(token)) return false;
  const { data } = await db.from(table).select("business_id").eq("public_token", token).maybeSingle();
  return data?.business_id ? isDemoBusiness(data.business_id as string) : false;
}

/** The demo customer "pays by card": mark it paid with the same fees a real card payment has. */
export async function demoPayByToken(token: string, method: "card" | "bank" = "card"): Promise<boolean> {
  const db = adminClient();
  if (!db || !(await isDemoToken("invoices", token))) return false;
  const { data } = await db.from("invoices").select("id, total_cents, status").eq("public_token", token).maybeSingle();
  if (!data || data.status !== "open") return false;
  const total = Number(data.total_cents);
  const { error } = await db.from("invoices").update({
    status: "paid", paid_method: method, paid_at: new Date().toISOString(),
    stripe_fee_cents: stripeFee(total, method), platform_fee_cents: cuadrixFee(total, method),
  }).eq("id", data.id).eq("status", "open");
  if (error) console.error("demo pay failed", error.message);
  return !error;
}

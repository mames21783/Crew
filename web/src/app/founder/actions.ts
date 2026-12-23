"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isPaidPlan } from "@/config/plans";
import { requireFounder } from "@/lib/founder";
import { parseMoney } from "@/lib/money";
import { liftCeiling } from "@/lib/safety";
import { translateSpoken } from "@/lib/conversation";
import { answerOwner } from "@/lib/owner-reply";
import { FIXED, ownerNews } from "@/lib/phone-message-rules";
import { siteOrigin } from "@/lib/origin";
import { deleteAccountNow } from "@/lib/account-deletion";

// Every action checks again that the founder is signed in: a server action
// can be called directly, without opening the page first.

async function db() {
  const { db } = await requireFounder();
  if (!db) throw new Error("SUPABASE_SECRET_KEY is not set");
  return db;
}

const text = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").trim().slice(0, max);
const isUuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);

// ---------------- Support ----------------

export async function replyToTicket(form: FormData) {
  const client = await db();
  const id = text(form, "$id", 40);
  const reply = text(form, "reply", 4000);
  if (!isUuid(id) || !reply) return;
  const { error } = await client
    .from("support_tickets")
    .update({ reply, status: "answered", replied_at: new Date().toISOString() })
    .eq("id", id);
  if (error) console.error("replyToTicket failed", error.message);
  revalidatePath("/founder/support");
  revalidatePath("/founder", "layout");
}

export async function setTicketStatus(form: FormData) {
  const client = await db();
  const id = text(form, "$id", 40);
  const status = text(form, "status", 20);
  if (!isUuid(id) || !["open", "answered", "closed"].includes(status)) return;
  const { error } = await client.from("support_tickets").update({ status }).eq("id", id);
  if (error) console.error("setTicketStatus failed", error.message);
  revalidatePath("/founder/support");
  revalidatePath("/founder", "layout");
}

// ---------------- Problem reports ----------------

/** Move a "Report a problem" along (new -> fixing -> fixed), and/or answer the person. */
export async function updateProblem(form: FormData) {
  const client = await db();
  const id = text(form, "$id", 40);
  const status = text(form, "status", 20);
  if (!isUuid(id)) return;
  const { data: old } = await client.from("problem_reports").select("*").eq("id", id).maybeSingle();
  if (!old) return;
  const patch: Record<string, string> = {};
  if (["new", "fixing", "fixed", "wont_fix"].includes(status)) patch.status = status;
  const wrote = form.has("reply") ? text(form, "reply", 4000) : "";
  const before = (old.reply_en || old.reply) as string;
  // Before 0060 runs, an answer is only shown in Help, as he wrote it.
  const canTell = old.told_by !== undefined;
  if (form.has("reply") && wrote !== before) {
    patch.reply = wrote;
    if (canTell) Object.assign(patch, { reply_en: "", told_by: "" });
  }
  const lang = old.app_lang === "en" ? "en" : "es";
  const news = canTell ? ownerNews({ status: patch.status ?? old.status, oldStatus: old.status, reply: wrote, oldReply: before, kind: old.kind ?? "" }) : null;
  if (news === "reply" && lang === "es") {
    const inSpanish = await translateSpoken(old.business_id, wrote, "es", "es");
    if (inSpanish?.translation) Object.assign(patch, { reply: inSpanish.translation, reply_en: wrote });
  }
  // "We're looking into it" is what it said until now.
  if (news === "fixed") Object.assign(patch, { reply: FIXED[lang], reply_en: FIXED.en });
  if (!Object.keys(patch).length) return;
  const { error } = await client.from("problem_reports").update(patch).eq("id", id);
  if (error) console.error("updateProblem failed", error.message);
  if (!error && news && !old.is_demo) {
    const { data: business } = old.business_id ? await client.from("businesses").select("owner_name, phone").eq("id", old.business_id).maybeSingle() : { data: null };
    const toldBy = await answerOwner(client, {
      businessId: old.business_id, phone: old.callback_phone || old.from_phone || business?.phone || "", lang, origin: await siteOrigin(),
      name: String(business?.owner_name ?? "").split(" ")[0], text: patch.reply ?? old.reply,
    });
    if (toldBy) await client.from("problem_reports").update({ told_by: toldBy }).eq("id", id);
  }
  revalidatePath("/founder/problems");
  revalidatePath("/founder", "layout");
}

/** An app error: fixed (comes back as new if it happens again) or ignored (noise). */
export async function setErrorStatus(form: FormData) {
  const client = await db();
  const id = text(form, "$id", 40);
  const status = text(form, "status", 20);
  if (!isUuid(id) || !["new", "fixed", "ignored"].includes(status)) return;
  const { error } = await client.from("app_errors").update({ status }).eq("id", id);
  if (error) console.error("setErrorStatus failed", error.message);
  revalidatePath("/founder/errors");
  revalidatePath("/founder", "layout");
}

// ---------------- Owners ----------------

/** "Unpause" on an owner paused by the hidden safety ceiling: back to normal for 24 hours. */
export async function unpauseOwner(form: FormData) {
  const client = await db();
  const businessId = text(form, "$business", 40);
  if (!isUuid(businessId)) return;
  await liftCeiling(client, businessId);
  revalidatePath(`/founder/owners/${businessId}`);
}

export async function addOwnerNote(form: FormData) {
  const client = await db();
  const businessId = text(form, "$business", 40);
  const body = text(form, "body", 4000);
  if (!isUuid(businessId) || !body) return;
  const { error } = await client.from("founder_notes").insert({ business_id: businessId, body });
  if (error) console.error("addOwnerNote failed", error.message);
  revalidatePath(`/founder/owners/${businessId}`);
}

export async function deleteOwnerNote(form: FormData) {
  const client = await db();
  const id = text(form, "$id", 40);
  const businessId = text(form, "$business", 40);
  if (!isUuid(id)) return;
  await client.from("founder_notes").delete().eq("id", id);
  revalidatePath(`/founder/owners/${businessId}`);
}

/**
 * Give an owner a paid plan for free (a partner, a friend, an early tester),
 * or take it back. Only when they aren't paying through Stripe.
 */
export async function setComp(form: FormData) {
  const client = await db();
  const businessId = text(form, "$business", 40);
  const plan = text(form, "plan", 20);
  if (!isUuid(businessId)) return;
  const { data: current } = await client
    .from("subscriptions")
    .select("status, stripe_subscription_id")
    .eq("business_id", businessId)
    .maybeSingle();
  const paying = current?.stripe_subscription_id && ["active", "trialing", "past_due"].includes(current.status);
  if (paying) redirect(`/founder/owners/${businessId}?comp=paying`);

  const update: Record<string, unknown> = isPaidPlan(plan)
    ? { business_id: businessId, plan, status: "comped", price_cents: 0, stripe_subscription_id: null, current_period_end: null }
    : { business_id: businessId, plan: "pilot", status: "pilot", price_cents: 0 };
  const { error } = await client.from("subscriptions").upsert(update, { onConflict: "business_id" });
  if (error) console.error("setComp failed", error.message);
  revalidatePath(`/founder/owners/${businessId}`);
  revalidatePath("/founder/owners");
}

// ---------------- Tasks ----------------

export async function addTask(form: FormData) {
  const client = await db();
  const title = text(form, "title", 300);
  const due = text(form, "due", 10);
  const businessId = text(form, "$business", 40);
  const back = text(form, "$back", 200) || "/founder";
  if (!title) return;
  const { error } = await client.from("founder_tasks").insert({
    title,
    due_on: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null,
    business_id: isUuid(businessId) ? businessId : null,
  });
  if (error) console.error("addTask failed", error.message);
  revalidatePath(back.startsWith("/founder") ? back : "/founder");
}

export async function toggleTask(form: FormData) {
  const client = await db();
  const id = text(form, "$id", 40);
  const done = form.get("done") === "1";
  const back = text(form, "$back", 200) || "/founder";
  if (!isUuid(id)) return;
  await client.from("founder_tasks").update({ done_at: done ? new Date().toISOString() : null }).eq("id", id);
  revalidatePath(back.startsWith("/founder") ? back : "/founder");
}

export async function deleteTask(form: FormData) {
  const client = await db();
  const id = text(form, "$id", 40);
  const back = text(form, "$back", 200) || "/founder";
  if (!isUuid(id)) return;
  await client.from("founder_tasks").delete().eq("id", id);
  revalidatePath(back.startsWith("/founder") ? back : "/founder");
}

// ---------------- Expenses ----------------

const CATEGORIES = ["hosting", "database", "ai", "voice", "texting", "email", "domains", "software", "marketing", "legal", "payroll", "contractors", "other"];

export async function addExpense(form: FormData) {
  const client = await db();
  const month = text(form, "month", 7); // YYYY-MM
  const category = text(form, "category", 20);
  const vendor = text(form, "vendor", 120);
  const note = text(form, "note", 300);
  const amount = parseMoney(text(form, "amount", 20));
  const repeat = Math.min(12, Math.max(1, Number(form.get("repeat") ?? 1) || 1));
  if (!/^\d{4}-\d{2}$/.test(month) || !CATEGORIES.includes(category) || amount === null) {
    redirect(`/founder/money?month=${encodeURIComponent(month)}&expense=error`);
  }
  // "Repeat for the next N months" for monthly bills like hosting.
  const [y, m] = month.split("-").map(Number);
  const rows = Array.from({ length: repeat }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 + i, 1));
    return { month: d.toISOString().slice(0, 10), category, vendor, note, amount_cents: amount };
  });
  const { error } = await client.from("platform_expenses").insert(rows);
  if (error) console.error("addExpense failed", error.message);
  revalidatePath("/founder/money");
  revalidatePath("/founder");
  redirect(`/founder/money?month=${month}`);
}

export async function deleteExpense(form: FormData) {
  const client = await db();
  const id = text(form, "$id", 40);
  const month = text(form, "$month", 7);
  if (!isUuid(id)) return;
  await client.from("platform_expenses").delete().eq("id", id);
  revalidatePath("/founder/money");
  redirect(`/founder/money?month=${month}`);
}

// ---------------- Settings ----------------

export async function saveSettings(form: FormData) {
  const client = await db();
  const limit = Math.round(Number(form.get("founding_limit")));
  const { error } = await client
    .from("platform_settings")
    .update({
      billing_open: form.get("billing_open") === "on",
      founding_limit: Number.isFinite(limit) && limit >= 0 ? Math.min(limit, 1_000_000) : 1000,
      announcement_es: text(form, "announcement_es", 300),
      announcement_en: text(form, "announcement_en", 300),
    })
    .eq("id", true);
  if (error) {
    console.error("saveSettings failed", error.message);
    redirect("/founder/settings?saved=error");
  }
  revalidatePath("/", "layout");
  redirect("/founder/settings?saved=1");
}


// ---------------- WhatsApp ----------------

/** Sends Cuadrix's WhatsApp message templates to Meta for approval (through Twilio). Safe to press again. */
export async function submitWhatsAppTemplates() {
  await db();
  const { submitTemplates } = await import("@/lib/whatsapp");
  const { submitted, errors } = await submitTemplates();
  if (errors.length) console.error("submitTemplates", errors);
  revalidatePath("/founder/settings");
  redirect(`/founder/settings?wa=${errors.length ? "error" : "ok"}&n=${submitted}`);
}

// ---------------- Referrals ----------------

export async function setReferralStatus(form: FormData) {
  const client = await db();
  const id = text(form, "$id", 40);
  const status = text(form, "status", 20);
  if (!isUuid(id) || !["new", "contacted", "closed"].includes(status)) return;
  // A counted referral already earned credit: closing it keeps the credit (talk to the owner first).
  const { error } = await client.from("referrals").update({ status }).eq("id", id).neq("status", "counted");
  if (error) console.error("setReferralStatus failed", error.message);
  revalidatePath("/founder/referrals");
  revalidatePath("/founder", "layout");
}

export async function saveReferralNote(form: FormData) {
  const client = await db();
  const id = text(form, "$id", 40);
  if (!isUuid(id)) return;
  const { error } = await client.from("referrals").update({ founder_note: text(form, "founder_note", 2000) }).eq("id", id);
  if (error) console.error("saveReferralNote failed", error.message);
  revalidatePath("/founder/referrals");
}

/** The friend signed up with a different phone or email: link them by hand. */
export async function linkReferral(form: FormData) {
  const client = await db();
  const id = text(form, "$id", 40);
  const businessId = text(form, "business_id", 40);
  if (!isUuid(id) || !isUuid(businessId)) return;
  const { data: ref } = await client.from("referrals").select("referrer_business_id").eq("id", id).maybeSingle();
  if (!ref || ref.referrer_business_id === businessId) return;
  const { error } = await client
    .from("referrals")
    .update({ referred_business_id: businessId, status: "joined", joined_at: new Date().toISOString() })
    .eq("id", id)
    .is("referred_business_id", null);
  if (error) {
    console.error("linkReferral failed", error.message);
    return;
  }
  // They may already have paid: count those months now.
  const { trackReferralPayment } = await import("@/lib/referrals");
  await trackReferralPayment(businessId);
  revalidatePath("/founder/referrals");
  revalidatePath("/founder", "layout");
}

// ---------------- Account deletion (store requirement) ----------------

/** Deletes the account (and an owner's whole business) for a "Delete my account" request. Can't be undone. */
export async function deleteAccountForRequest(form: FormData) {
  const client = await db();
  const id = text(form, "id", 40);
  if (!isUuid(id) || form.get("sure") !== "on") return;
  const result = await deleteAccountNow(client, id);
  if (!result.ok) console.error("account deletion failed", result.problem);
  revalidatePath("/founder");
}

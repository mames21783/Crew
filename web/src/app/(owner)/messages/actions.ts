"use server";

import { guided } from "@/lib/guide";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCustomer, getEstimate, getInvoice, getViewer, requireBusiness, hasEstimates } from "@/lib/data";
import { isDemoViewer } from "@/lib/demo-server";
import { sendFromOwner, type SendOutcome } from "@/lib/inbox";
import { summarizeConversation } from "@/lib/chat-summary";
import { siteOrigin } from "@/lib/origin";
import { normalizePhone } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { whatsappConfigured } from "@/lib/whatsapp";
import { markEstimateSent } from "../estimates/actions";
import { markInvoiceSent } from "../money/actions";
import { getJob } from "@/lib/jobs";
import { reminderText } from "@/lib/auto-reminders";

export type ChatProblem = Extract<SendOutcome, { ok: false }>["problem"];
export type ChatState = { problem: ChatProblem | null; sentAt: number };

/** Who may send: owners and office staff, never admin mode. Null when it can't go out at all. */
async function sender() {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return null;
  const demo = await isDemoViewer();
  const db = adminClient();
  if (!db) return null;
  return { business, demo, db, ready: demo || whatsappConfigured, viewer: await getViewer() };
}

/** The owner writes to a customer in the inbox. */
export async function sendChatMessage(_prev: ChatState, form: FormData): Promise<ChatState> {
  const s = await sender();
  if (!s) return { problem: "config", sentAt: 0 };
  if (!s.ready) return { problem: "config", sentAt: 0 };
  const text = String(form.get("text") ?? "").trim().slice(0, 1500);
  if (!text) return { problem: null, sentAt: 0 };
  const customer = await getCustomer(String(form.get("$customer") ?? ""));
  if (!customer) return { problem: "other", sentAt: 0 };
  try {
    const out = await sendFromOwner(s.db, {
      business: s.business, customer, userId: s.viewer.id, origin: await siteOrigin(), demo: s.demo,
      message: { kind: "text", text, voice: form.get("voice") === "1" },
    });
    revalidatePath(`/messages/${customer.id}`);
    return out.ok ? { problem: null, sentAt: Date.now() } : { problem: out.problem, sentAt: 0 };
  } catch (error) {
    console.error("sendChatMessage failed", error);
    return { problem: "other", sentAt: 0 };
  }
}

/** "Send by WhatsApp, translated" on an estimate or invoice: goes from the Cuadrix number, then opens the chat. */
export async function sendDocByWhatsApp(form: FormData) {
  const kind = form.get("kind") === "invoice" ? "invoice" : "estimate";
  const id = String(form.get("$id") ?? "");
  const back = kind === "invoice" ? `/invoices/${id}` : `/estimates/${id}`;
  // From the first steps, with the pointers on.
  const practice = kind === "estimate" && form.get("$guia") === "1";
  const problemAt = (wa: string) => (practice ? guided(`${back}?wa=${wa}`) : `${back}?wa=${wa}`);
  const s = await sender();
  if (!s || !s.ready) redirect(problemAt("config"));
  const doc = kind === "invoice" ? await getInvoice(id) : await getEstimate(id);
  if (!doc?.customers) redirect(problemAt("other"));
  const customer = await getCustomer(doc.customers.id);
  if (!customer) redirect(problemAt("other"));
  const origin = await siteOrigin();
  let out: SendOutcome;
  try {
    out = await sendFromOwner(s.db, {
      business: s.business, customer, userId: s.viewer.id, origin, demo: s.demo,
      message: { kind, number: doc.number, link: `${origin}/${kind === "invoice" ? "i" : "e"}/${doc.public_token}` },
    });
  } catch (error) {
    console.error("sendDocByWhatsApp failed", error);
    out = { ok: false, problem: "other" };
  }
  if (!out.ok) redirect(problemAt(out.problem));
  if (kind === "invoice") await markInvoiceSent(id);
  else await markEstimateSent(id);
  // The first estimate sent ends the first steps: its page says so and leads back to Home.
  if (practice) redirect(guided(back));
  if (kind === "estimate" && (await hasEstimates(1))) redirect(back);
  redirect(`/messages/${customer.id}`);
}

/** "Save summary to notes" in a chat: summarizes what's new since the last summary. */
export async function summarizeChat(form: FormData) {
  const s = await sender();
  const customer = await getCustomer(String(form.get("$customer") ?? ""));
  if (!s || !customer) redirect("/messages");
  const { data: conv } = await s.db.from("conversations").select("id")
    .eq("business_id", s.business.id).eq("customer_id", customer.id).maybeSingle();
  const saved = conv ? await summarizeConversation(s.db, conv.id) : false;
  revalidatePath(`/customers/${customer.id}`);
  redirect(`/messages/${customer.id}?summary=${saved ? "1" : "0"}`);
}

/** "Ask for a Google review" on a finished job: once per customer, from the Cuadrix number. */
export async function sendReviewRequest(form: FormData) {
  const jobId = String(form.get("$job") ?? "");
  const back = `/schedule/${jobId}`;
  const s = await sender();
  if (!s || !s.ready) redirect(`${back}?review=config`);
  const job = await getJob(jobId);
  if (!job?.customer) redirect(`${back}?review=other`);
  const customer = await getCustomer(job.customer.id);
  if (!customer) redirect(`${back}?review=other`);
  const { data: settings } = await s.db.from("reminder_settings").select("*").eq("business_id", s.business.id).maybeSingle();
  const link = String(settings?.review_link ?? "");
  if (!link) redirect("/settings/reminders?bad=nolink");
  // Claim first, so a double tap or the morning run can't ask twice.
  const claim = { business_id: s.business.id, kind: "review", ref_id: customer.id, step: 1 };
  const { error: claimError } = await s.db.from("reminder_log").insert(claim);
  if (claimError) redirect(`${back}?review=already`);
  let out: SendOutcome;
  try {
    out = await sendFromOwner(s.db, {
      business: s.business, customer, userId: s.viewer.id, origin: await siteOrigin(), demo: s.demo,
      message: { kind: "text", text: reminderText("review", s.business.owner_language === "en" ? "en" : "es", { name: customer.name, link }) },
    });
  } catch (error) {
    console.error("sendReviewRequest failed", error);
    out = { ok: false, problem: "other" };
  }
  if (!out.ok) {
    await s.db.from("reminder_log").delete().eq("kind", "review").eq("ref_id", customer.id).eq("step", 1);
    redirect(`${back}?review=${out.problem}`);
  }
  revalidatePath(back);
  redirect(`/messages/${customer.id}`);
}

/** "New message": a customer with no cell number gets one, then the chat opens. */
export async function addPhoneAndChat(form: FormData) {
  const { business, role } = await requireBusiness();
  const id = String(form.get("$customer") ?? "");
  const raw = String(form.get("phone") ?? "").trim().slice(0, 40);
  const back = `/messages/new?customer=${encodeURIComponent(id)}`;
  if (role !== "owner" && role !== "office") redirect("/messages");
  if (!normalizePhone(raw)) redirect(`${back}&error=phone`);
  const customer = await getCustomer(id);
  if (!customer) redirect("/messages/new");
  const db = await createClient();
  const { error } = await db.from("customers").update({ phone: raw }).eq("id", customer.id).eq("business_id", business.id);
  if (error) {
    console.error("addPhoneAndChat failed", error.message);
    redirect(`${back}&error=save`);
  }
  revalidatePath(`/customers/${customer.id}`);
  redirect(`/messages/${customer.id}`);
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCustomer, getEstimate, getInvoice, getViewer, requireBusiness } from "@/lib/data";
import { isDemoViewer } from "@/lib/demo-server";
import { sendFromOwner, type SendOutcome } from "@/lib/inbox";
import { summarizeConversation } from "@/lib/chat-summary";
import { siteOrigin } from "@/lib/origin";
import { adminClient } from "@/lib/supabase/admin";
import { whatsappConfigured } from "@/lib/whatsapp";
import { markEstimateSent } from "../estimates/actions";
import { markInvoiceSent } from "../money/actions";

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
      message: { kind: "text", text },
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
  const s = await sender();
  if (!s || !s.ready) redirect(`${back}?wa=config`);
  const doc = kind === "invoice" ? await getInvoice(id) : await getEstimate(id);
  if (!doc?.customers) redirect(`${back}?wa=other`);
  const customer = await getCustomer(doc.customers.id);
  if (!customer) redirect(`${back}?wa=other`);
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
  if (!out.ok) redirect(`${back}?wa=${out.problem}`);
  if (kind === "invoice") await markInvoiceSent(id);
  else await markEstimateSent(id);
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

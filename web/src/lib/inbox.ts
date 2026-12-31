import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { translateChat } from "./chat-translate";
import { whatsappCostMicros } from "./costs";
import { logSpeechUsage, logUsage, logVoiceUsage } from "./usage";
import { deleteTwilioMedia, fetchTwilioMedia, sendSms, sendWhatsApp, smsReady } from "./whatsapp";
import { MAX_AUDIO_BYTES, transcribe } from "./voice";
import { synthesize } from "./speech";
import { docLine } from "./chat-view";
import { smsBody } from "./reminder-channels";
import { smsCostMicros } from "./costs";
import { textablePhone } from "./sms-consent";
import { notifyBusiness } from "./push";
import { newChatCeilingReached, spendCeilingReached } from "./safety";
import {
  DEMO_DOC_REPLY, DEMO_REPLIES, findTemplate, fromWaAddress, MEDIA_LABEL, mediaExtension, mediaKind, pickConversation, renderTemplate, templateValue,
  waPhone, windowOpen, withBusinessName, type MessageStatus,
} from "./whatsapp-rules";

// The translated WhatsApp inbox: owner -> customer and customer -> owner.
// Every write here uses the server's client (the secret key); callers check
// who is asking first. Customers only ever get messages the owner sent.

export type Conversation = {
  id: string;
  business_id: string;
  customer_id: string;
  phone: string;
  preview: string;
  unread: number;
  last_message_at: string | null;
  last_inbound_at: string | null;
  last_outbound_at: string | null;
  last_alert_at: string | null;
  /** How the customer last wrote: the owner's answer goes back the same way (0053). */
  channel?: "whatsapp" | "sms";
};

export type ChatMessage = {
  id: string;
  direction: "in" | "out";
  body: string;
  body_lang: string;
  translation: string;
  translation_lang: string;
  kind: "text" | "estimate" | "invoice" | "media";
  status: MessageStatus;
  error: string;
  created_at: string;
  channel?: "whatsapp" | "sms";
  /** A voice note, photo or file the customer sent (0054). Twilio's link until our copy is saved. */
  media_url?: string;
  media_path?: string;
  media_type?: string;
};

/** Private bucket for what customers send in Messages, one folder per business. */
export const CHAT_MEDIA_BUCKET = "chat-media";

/** body_lang for a message with no words to translate (a photo with no caption, a voice note with no clear words). */
export const NO_WORDS = "-";

type Lang = "es" | "en";
type OwnerBusiness = { id: string; name: string; owner_language: Lang };
type ChatCustomer = { id: string; name: string; phone: string; language: Lang };

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name.trim();

export async function ensureConversation(db: SupabaseClient, businessId: string, customer: ChatCustomer, phone: string): Promise<Conversation> {
  const { data, error } = await db.from("conversations")
    .upsert({ business_id: businessId, customer_id: customer.id, phone }, { onConflict: "business_id,customer_id" })
    .select("*").single();
  if (error) throw error;
  return data as Conversation;
}

export type SendOutcome = { ok: true; conversationId: string } | { ok: false; problem: "nophone" | "translate" | "window" | "template" | "number" | "config" | "other" | "demoLimit" };

/**
 * The owner sends a message, an estimate or an invoice to a customer from the Cuadrix number.
 * Free text is translated into the customer's language first.
 */
export async function sendFromOwner(db: SupabaseClient, opts: {
  business: OwnerBusiness;
  customer: ChatCustomer;
  userId: string;
  origin: string;
  demo: boolean;
  /** voice: the customer also gets the translation as a WhatsApp voice note, for people who'd rather listen than read. */
  /** inTemplate: the same words without the greeting, for when they go inside the approved message, which has its own. */
  message: { kind: "text"; text: string; voice?: boolean; inTemplate?: string } | { kind: "estimate" | "invoice"; number: number; link: string };
}): Promise<SendOutcome> {
  const { business, customer, message } = opts;
  const phone = waPhone(customer.phone);
  if (!phone) return { ok: false, problem: "nophone" };
  const ownerLang = business.owner_language === "en" ? "en" : "es";
  const custLang = customer.language === "es" ? "es" : "en";
  // Hidden safety ceiling (lib/safety-rules.ts): stops a bot or stolen login from spamming
  // people or running up the bill. Far above any real owner; no limit message is shown.
  if (!opts.demo && (await newChatCeilingReached(db, business.id, customer.id) || await spendCeilingReached(business.id))) {
    return { ok: false, problem: "other" };
  }
  const conv = await ensureConversation(db, business.id, customer, phone);

  if (opts.demo) {
    const { count } = await db.from("messages").select("id", { count: "exact", head: true }).eq("business_id", business.id);
    if ((count ?? 0) >= 80) return { ok: false, problem: "demoLimit" };
  }

  // What the customer reads, and the owner's own words.
  let row: Pick<ChatMessage, "body" | "body_lang" | "translation" | "translation_lang" | "kind">;
  let customerReads: string;
  let ownerPreview: string;
  const values = { "1": templateValue(firstName(customer.name)), "2": templateValue(business.name) };
  if (message.kind === "text") {
    const tr = await translateChat(business.id, message.text, custLang, true);
    if (!tr) return { ok: false, problem: "translate" };
    customerReads = tr.text || message.text;
    row = { kind: "text", body: message.text, body_lang: tr.lang, translation: tr.lang === custLang ? "" : tr.text, translation_lang: custLang };
    ownerPreview = message.text;
  } else {
    customerReads = renderTemplate(findTemplate(message.kind, custLang), { ...values, "3": message.link });
    ownerPreview = docLine[ownerLang][message.kind](message.number);
    row = { kind: message.kind, body: customerReads, body_lang: custLang, translation: ownerPreview, translation_lang: ownerLang };
  }

  const { data: inserted, error } = await db.from("messages").insert({
    ...row, business_id: business.id, conversation_id: conv.id, direction: "out",
    status: opts.demo ? "demo" : "queued", sent_by: opts.userId,
  }).select("id").single();
  if (error) throw error;

  const now = new Date();
  let failed: SendOutcome | null = null;
  // The customer last wrote by text: answer by text, to the number that agreed to texts.
  const smsTo = !opts.demo && conv.channel === "sms" && smsReady ? await textablePhone(db, business.id, customer.id) : null;
  if (smsTo) {
    await db.from("messages").update({ channel: "sms" }).eq("id", inserted.id);
    const body = smsBody(business.name, customerReads, custLang, message.kind !== "text");
    const sent = await sendSms(smsTo, body, opts.origin.startsWith("https://") ? `${opts.origin}/api/twilio/status` : undefined);
    if (sent.ok) {
      await db.from("messages").update({
        twilio_sid: sent.sid || null, status: sent.status === "sent" ? "sent" : "queued",
        ...(message.kind === "text" && message.voice ? { error: VOICE_BY_TEXT } : {}),
      }).eq("id", inserted.id);
      await logUsage(business.id, "sms", 1, smsCostMicros(body));
    } else {
      await db.from("messages").update({ status: "failed", error: sent.error }).eq("id", inserted.id);
      failed = { ok: false, problem: sent.problem };
    }
  } else if (!opts.demo) {
    const free = windowOpen(conv.last_inbound_at, now);
    const callback = opts.origin.startsWith("https://") ? `${opts.origin}/api/twilio/status` : undefined;
    let inside = customerReads;
    if (!free && message.kind === "text" && message.inTemplate) {
      inside = (await translateChat(business.id, message.inTemplate, custLang, true))?.text || customerReads;
    }
    const sent = free
      ? await sendWhatsApp(phone, { text: withBusinessName(business.name, customerReads) }, callback)
      : await sendWhatsApp(phone, {
        template: message.kind === "text" ? "message" : message.kind, lang: custLang,
        values: { ...values, "3": message.kind === "text" ? templateValue(inside) : message.link },
      }, callback);
    if (sent.ok) {
      await db.from("messages").update({ twilio_sid: sent.sid || null, status: sent.status === "sent" ? "sent" : "queued" }).eq("id", inserted.id);
      await logUsage(business.id, "whatsapp", 1, whatsappCostMicros(!free));
      if (message.kind === "text" && message.voice) {
        // Voice notes are free-form messages: WhatsApp only allows them inside the 24-hour window.
        if (free) await sendVoiceNote(db, { businessId: business.id, conversationId: conv.id, messageId: inserted.id, phone, text: customerReads, lang: custLang });
        else await db.from("messages").update({ error: VOICE_LATER }).eq("id", inserted.id);
      }
    } else {
      await db.from("messages").update({ status: "failed", error: sent.error }).eq("id", inserted.id);
      failed = { ok: false, problem: sent.problem };
    }
  }

  await db.from("conversations").update({
    last_outbound_at: now.toISOString(), last_message_at: now.toISOString(), preview: ownerPreview.slice(0, 300),
  }).eq("id", conv.id);

  if (opts.demo && message.kind === "text" && message.voice) {
    // Demo: make the voice note so the owner can hear it; nothing is sent.
    await sendVoiceNote(db, { businessId: business.id, conversationId: conv.id, messageId: inserted.id, phone: null, text: customerReads, lang: custLang });
  }
  if (opts.demo) await demoReply(db, business, customer, conv.id, message.kind === "text" ? null : DEMO_DOC_REPLY, now);
  return failed ?? { ok: true, conversationId: conv.id };
}

/** Shown under a sent message when its voice note couldn't go (error column). */
export const VOICE_LATER = "voice:window";
export const VOICE_BY_TEXT = "voice:sms";
export const VOICE_FAILED = "voice:failed";

/**
 * The owner's (translated) words as a voice note in the customer's language, after
 * the text. Kept in the business's private folder so the owner can hear what was sent.
 * phone null = demo: made and kept, not sent.
 */
async function sendVoiceNote(db: SupabaseClient, v: { businessId: string; conversationId: string; messageId: string; phone: string | null; text: string; lang: Lang }) {
  const failed = () => db.from("messages").update({ error: VOICE_FAILED }).eq("id", v.messageId);
  const spoken = await synthesize(v.text, v.lang, "ogg");
  if (!spoken.ok) return failed();
  await logSpeechUsage(v.businessId, spoken.chars);
  const path = `${v.businessId}/${v.conversationId}/${v.messageId}-voice.ogg`;
  const { error } = await db.storage.from(CHAT_MEDIA_BUCKET).upload(path, spoken.audio, { contentType: spoken.contentType, upsert: true });
  if (error) {
    console.error("voice note upload failed", error.message);
    return failed();
  }
  await db.from("messages").update({ media_path: path, media_type: spoken.contentType }).eq("id", v.messageId);
  if (!v.phone) return;
  // Twilio downloads it once, right away; the link expires soon after.
  const { data: link } = await db.storage.from(CHAT_MEDIA_BUCKET).createSignedUrl(path, 60 * 60);
  if (!link) return failed();
  const sent = await sendWhatsApp(v.phone, { text: "", mediaUrl: link.signedUrl });
  if (!sent.ok) return failed();
  await logUsage(v.businessId, "whatsapp", 1, whatsappCostMicros(false));
}

/** Demo mode: the sample customer "answers" a few seconds later, in their own language. */
async function demoReply(db: SupabaseClient, business: OwnerBusiness, customer: ChatCustomer, conversationId: string, fixed: { en: string; es: string } | null, now: Date) {
  const { count } = await db.from("messages").select("id", { count: "exact", head: true }).eq("conversation_id", conversationId).eq("direction", "in");
  const reply = fixed ?? DEMO_REPLIES[(count ?? 0) % DEMO_REPLIES.length];
  const custLang = customer.language === "es" ? "es" : "en";
  const ownerLang = business.owner_language === "en" ? "en" : "es";
  const at = new Date(now.getTime() + 6000).toISOString();
  await db.from("messages").insert({
    business_id: business.id, conversation_id: conversationId, direction: "in", kind: "text", status: "received",
    body: reply[custLang], body_lang: custLang,
    translation: custLang === ownerLang ? "" : reply[ownerLang], translation_lang: ownerLang, created_at: at,
  });
  const { data: conv } = await db.from("conversations").select("unread").eq("id", conversationId).single();
  await db.from("conversations").update({
    unread: (conv?.unread ?? 0) + 1, last_inbound_at: at, last_message_at: at, preview: reply[ownerLang],
  }).eq("id", conversationId);
}

/**
 * A customer wrote to the Cuadrix number. Saves it in the conversation of the
 * business that wrote to them last. Returns null for an unknown number or a repeat.
 */
export async function receiveFromCustomer(db: SupabaseClient, input: {
  from: string; body: string; sid: string; numMedia: number; mediaUrl?: string; mediaType?: string; channel?: "whatsapp" | "sms";
}) {
  const phone = fromWaAddress(input.from);
  if (!phone || !input.sid) return null;
  const { data: seen } = await db.from("messages").select("id").eq("twilio_sid", input.sid).maybeSingle();
  if (seen) return null; // Twilio sent it twice
  const { data: candidates } = await db.from("conversations")
    .select("*").eq("phone", phone);
  const conv = pickConversation((candidates ?? []) as (Conversation & { unread: number })[]);
  if (!conv) return null;

  const body = input.body.trim().slice(0, 4000);
  const mediaUrl = input.numMedia > 0 ? String(input.mediaUrl ?? "").slice(0, 1000) : "";
  const mediaType = String(input.mediaType ?? "").slice(0, 100);
  const { data: biz } = await db.from("businesses").select("owner_language").eq("id", conv.business_id).maybeSingle();
  const ownerLang: Lang = biz?.owner_language === "en" ? "en" : "es";
  const label = MEDIA_LABEL[ownerLang][mediaKind(mediaType)];
  const media = mediaUrl !== "" || (!body && input.numMedia > 0);
  const { data: inserted, error } = await db.from("messages").insert({
    business_id: conv.business_id, conversation_id: conv.id, direction: "in", status: "received",
    kind: media ? "media" : "text", body, twilio_sid: input.sid,
    // Only texts and files write the newer columns, so plain WhatsApp keeps working before 0053/0054 run.
    ...(input.channel === "sms" ? { channel: "sms" } : {}),
    ...(mediaUrl ? { media_url: mediaUrl, media_type: mediaType } : {}),
    ...(media && !body && !mediaUrl ? { body_lang: NO_WORDS } : {}),
  }).select("id").single();
  if (error) {
    if (error.code === "23505") return null;
    throw error;
  }
  const now = new Date().toISOString();
  await db.from("conversations").update({
    unread: (conv.unread ?? 0) + 1, last_inbound_at: now, last_message_at: now, preview: (body || (media ? label : "")).slice(0, 300),
    ...(input.channel === "sms" ? { channel: "sms" } : conv.channel === "sms" ? { channel: "whatsapp" } : {}),
  }).eq("id", conv.id);
  return { messageId: inserted.id as string, conversationId: conv.id, businessId: conv.business_id, customerId: conv.customer_id, phone };
}

/**
 * A customer sent a voice note, photo or file: copy it from Twilio into the business's
 * private folder, then write down what a voice note says. The player shows even when
 * the words can't be made out. True when there's nothing left to do.
 */
export async function saveIncomingMedia(db: SupabaseClient, messageId: string): Promise<boolean> {
  const { data: msg } = await db.from("messages")
    .select("*").eq("id", messageId).maybeSingle();
  if (!msg || !msg.media_url || msg.media_path) return true;
  const file = await fetchTwilioMedia(msg.media_url);
  if (!file.ok) {
    await db.from("messages").update({ media_url: "", error: "media", ...(msg.body ? {} : { body_lang: NO_WORDS }) }).eq("id", msg.id);
    return true;
  }
  const type = (msg.media_type || file.contentType || "application/octet-stream").slice(0, 100);
  const path = `${msg.business_id}/${msg.conversation_id}/${msg.id}.${mediaExtension(type)}`;
  const { error: upload } = await db.storage.from(CHAT_MEDIA_BUCKET).upload(path, file.bytes, { contentType: type, upsert: true });
  if (upload) {
    console.error("chat media upload failed", upload.message);
    return false; // Twilio still has it: the chat page tries again
  }
  await deleteTwilioMedia(msg.media_url);

  let words = msg.body as string;
  if (mediaKind(type) === "voice" && !words && file.bytes.byteLength <= MAX_AUDIO_BYTES && !(await spendCeilingReached(msg.business_id))) {
    const heard = await transcribe(file.bytes, type);
    if (heard.ok) {
      words = heard.text.slice(0, 4000);
      await logVoiceUsage(msg.business_id, heard.seconds);
    }
  }
  await db.from("messages").update({
    media_url: "", media_path: path, media_type: type, body: words, ...(words ? {} : { body_lang: NO_WORDS }),
  }).eq("id", msg.id);
  if (words && words !== msg.body) {
    // The inbox list shows what was said; translateIncoming swaps in the translation next.
    await db.from("conversations").update({ preview: words.slice(0, 300) }).eq("id", msg.conversation_id);
  }
  return true;
}

async function loadContext(db: SupabaseClient, conversationId: string) {
  const { data } = await db.from("conversations")
    .select("*, businesses (id, name, owner_language, phone), customers (id, name, phone, language)")
    .eq("id", conversationId).single();
  if (!data) return null;
  const one = <T,>(v: T | T[]) => (Array.isArray(v) ? v[0] : v);
  return {
    conv: data as Conversation,
    business: one(data.businesses) as OwnerBusiness & { phone: string },
    customer: one(data.customers) as ChatCustomer,
  };
}

/** Translate a customer's message into the owner's language. True when it's done. */
export async function translateIncoming(db: SupabaseClient, messageId: string, businessId: string, ownerLang: Lang, updatePreviewOf?: string): Promise<boolean> {
  const { data: msg } = await db.from("messages").select("id, body, kind, body_lang").eq("id", messageId).single();
  if (!msg || (msg.kind !== "text" && msg.kind !== "media") || !msg.body || msg.body_lang) return true;
  const tr = await translateChat(businessId, msg.body, ownerLang, false);
  if (!tr) return false;
  const translation = tr.lang === ownerLang ? "" : tr.text;
  await db.from("messages").update({ body_lang: tr.lang || "?", translation, translation_lang: ownerLang }).eq("id", messageId);
  if (updatePreviewOf) {
    await db.from("conversations").update({ preview: (translation || msg.body).slice(0, 300) })
      .eq("id", updatePreviewOf).eq("preview", msg.body.slice(0, 300));
  }
  return true;
}

/**
 * After a reply comes in: translate it, then tell the owner on their own
 * WhatsApp (at most once every 15 minutes per customer).
 */
export async function finishIncoming(db: SupabaseClient, messageId: string, conversationId: string, origin: string) {
  const ctx = await loadContext(db, conversationId);
  if (!ctx) return;
  const ownerLang: Lang = ctx.business.owner_language === "en" ? "en" : "es";
  await saveIncomingMedia(db, messageId);
  await translateIncoming(db, messageId, ctx.business.id, ownerLang, conversationId);
  // A push to the store app on every message (free), before the WhatsApp alert (which waits 15 minutes between alerts).
  const { data: pushed } = await db.from("messages").select("*").eq("id", messageId).single();
  const said = (m: Partial<ChatMessage> | null) => {
    if (!m) return "";
    const words = m.translation || m.body || "";
    if (m.kind !== "media") return words;
    const label = MEDIA_LABEL[ownerLang][mediaKind(m.media_type)];
    return words ? `${label}: ${words}` : label;
  };
  await notifyBusiness(ctx.business.id, {
    kind: "customerMessage", customer: ctx.customer.name, text: said(pushed), url: `/messages/${ctx.customer.id}`,
  }, db);

  const ownerPhone = waPhone(ctx.business.phone);
  const last = ctx.conv.last_alert_at ? new Date(ctx.conv.last_alert_at).getTime() : 0;
  if (!ownerPhone || Date.now() - last < 15 * 60 * 1000 || !origin.startsWith("https://")) return;
  const sent = await sendWhatsApp(ownerPhone, {
    template: "owner_alert", lang: ownerLang,
    values: {
      "1": templateValue(ctx.customer.name),
      "2": templateValue(said(pushed), "📎", 500),
      "3": `${origin}/messages/${ctx.customer.id}`,
    },
  });
  if (sent.ok) {
    await db.from("conversations").update({ last_alert_at: new Date().toISOString() }).eq("id", conversationId);
    await logUsage(ctx.business.id, "whatsapp", 1, whatsappCostMicros(true));
  }
}

/** Twilio reports a message was sent, delivered, read or failed. */
export async function applyStatus(db: SupabaseClient, sid: string, twilioStatus: string, errorCode: string | null, next: (current: MessageStatus) => MessageStatus): Promise<boolean> {
  const { data } = await db.from("messages").select("id, status").eq("twilio_sid", sid).maybeSingle();
  if (!data) return false;
  const status = next(data.status as MessageStatus);
  if (status === data.status) return true;
  await db.from("messages").update({ status, ...(status === "failed" ? { error: `${errorCode ?? ""} ${twilioStatus}`.trim().slice(0, 300) } : {}) }).eq("id", data.id);
  return true;
}

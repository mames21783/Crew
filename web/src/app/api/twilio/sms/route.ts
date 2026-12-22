import { after } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { finishIncoming, receiveFromCustomer } from "@/lib/inbox";
import { readTwilioForm, requestOrigin } from "@/lib/twilio-request";
import { keywordOf, recordInbound, recordKeyword } from "@/lib/sms-consent";
import { fromWaAddress } from "@/lib/whatsapp-rules";

// Twilio calls this when a customer TEXTS (SMS) the Cuadrix number.
// Set in Twilio: Messaging -> Services -> the 10DLC Messaging Service -> Integration ->
// "Send a webhook", Request URL = https://cuadrix.app/api/twilio/sms (POST).
// Twilio itself answers STOP / HELP / START and blocks texts after STOP; here we
// just remember it, so reminders skip that number too.
export const maxDuration = 60;

const EMPTY = '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';
const twiml = () => new Response(EMPTY, { headers: { "Content-Type": "text/xml" } });

export async function POST(request: Request) {
  const params = await readTwilioForm(request);
  if (!params) return new Response("Forbidden", { status: 403 });
  const db = adminClient();
  if (!db) return new Response("Not set up", { status: 503 });

  const phone = fromWaAddress(params.From);
  const body = params.Body ?? "";
  const keyword = keywordOf(body);
  if (phone && keyword) await recordKeyword(db, phone, keyword);

  const saved = await receiveFromCustomer(db, {
    from: params.From ?? "", body, sid: params.MessageSid ?? "", numMedia: Number(params.NumMedia ?? 0) || 0,
    mediaUrl: params.MediaUrl0 ?? "", mediaType: params.MediaContentType0 ?? "", channel: "sms",
  });
  if (saved) {
    // Writing to us is a yes to an answer by text (a STOP stays a STOP).
    if (keyword !== "stop") await recordInbound(db, saved.businessId, saved.customerId, saved.phone);
    const origin = requestOrigin(request);
    after(() => finishIncoming(db, saved.messageId, saved.conversationId, origin).catch((e) => console.error("finishIncoming failed", e)));
  }
  return twiml();
}

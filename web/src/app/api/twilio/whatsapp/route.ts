import { after } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { finishIncoming, receiveFromCustomer } from "@/lib/inbox";
import { readTwilioForm, requestOrigin } from "@/lib/twilio-request";

// Twilio calls this when a customer writes to the Cuadrix WhatsApp number.
// Set in Twilio: Messaging -> Senders -> WhatsApp senders -> the number ->
// "Webhook URL for incoming messages" = https://cuadrix.app/api/twilio/whatsapp (POST).
export const maxDuration = 60;

const EMPTY = '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';
const twiml = () => new Response(EMPTY, { headers: { "Content-Type": "text/xml" } });

export async function POST(request: Request) {
  const params = await readTwilioForm(request);
  if (!params) return new Response("Forbidden", { status: 403 });
  const db = adminClient();
  if (!db) return new Response("Not set up", { status: 503 });

  const saved = await receiveFromCustomer(db, {
    from: params.From ?? "", body: params.Body ?? "", sid: params.MessageSid ?? "", numMedia: Number(params.NumMedia ?? 0) || 0,
    mediaUrl: params.MediaUrl0 ?? "", mediaType: params.MediaContentType0 ?? "",
  });
  if (saved) {
    const origin = requestOrigin(request);
    // Answer Twilio right away; translate and tell the owner just after.
    after(() => finishIncoming(db, saved.messageId, saved.conversationId, origin).catch((e) => console.error("finishIncoming failed", e)));
  }
  return twiml();
}

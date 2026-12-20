import { adminClient } from "@/lib/supabase/admin";
import { applyStatus } from "@/lib/inbox";
import { nextStatus } from "@/lib/whatsapp-rules";
import { readTwilioForm } from "@/lib/twilio-request";

// Twilio reports here when a message we sent was delivered, read or failed.
// The address is sent with each message, so nothing to set up in Twilio.
export async function POST(request: Request) {
  const params = await readTwilioForm(request);
  if (!params) return new Response("Forbidden", { status: 403 });
  const db = adminClient();
  const sid = params.MessageSid ?? "";
  const status = params.MessageStatus ?? "";
  if (db && sid && status) await applyStatus(db, sid, status, params.ErrorCode ?? null, (current) => nextStatus(current, status));
  return new Response(null, { status: 204 });
}

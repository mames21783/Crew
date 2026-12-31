import { after } from "next/server";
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
  if (db && sid && status) {
    const save = () => applyStatus(db, sid, status, params.ErrorCode ?? null, (current) => nextStatus(current, status));
    // A quick answer can get here before the message's id is saved: look once more, or a failure is lost.
    if (!(await save())) after(async () => {
      await new Promise((r) => setTimeout(r, 3000));
      await save();
    });
  }
  return new Response(null, { status: 204 });
}

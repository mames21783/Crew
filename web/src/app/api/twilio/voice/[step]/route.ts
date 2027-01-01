import { after } from "next/server";
import { customerPickedUp, dialFinished, endCall, findBySid, incomingCall, incomingGo, incomingPick, ownerPickedUp, ownerReady, relayFailed, relayPlain } from "@/lib/calls";
import { HANGUP, langOfKey, lupeTag, twiml } from "@/lib/call-rules";
import { messageWords } from "@/lib/phone-message-rules";
import { askForMessage, handleMessage, saveMessage } from "@/lib/phone-messages";
import { adminClient } from "@/lib/supabase/admin";
import { readTwilioForm, requestOrigin } from "@/lib/twilio-request";

// Twilio asks here what to do at each moment of a translated call.
// Set in Twilio: Phone Numbers -> +1 914-647-6987 -> Voice -> "A call comes in":
// Webhook https://cuadrix.app/api/twilio/voice/incoming (POST), and "Call status changes":
// https://cuadrix.app/api/twilio/voice/status (POST), so the owner's side ends when a caller
// hangs up. The other addresses go out with each call.
// A message left for Cuadrix is written down and answered after the call, so there is time for that.
export const maxDuration = 300;

const reply = (body: string) => new Response(body, { headers: { "Content-Type": "text/xml" } });
/** Twilio didn't accept the settings we asked for. */
const BAD_SETTINGS = new Set(["64101", "64106"]);
/** The call (or just one side of it) is over. */
const OVER = new Set(["completed", "busy", "no-answer", "failed", "canceled"]);

export async function POST(request: Request, { params }: RouteContext<"/api/twilio/voice/[step]">) {
  const { step } = await params;
  const form = await readTwilioForm(request);
  if (!form) return new Response("Forbidden", { status: 403 });
  const db = adminClient();
  if (!db) return new Response("Not set up", { status: 503 });
  const query = new URL(request.url).searchParams;
  const callId = query.get("call") ?? "";
  const origin = requestOrigin(request);
  try {
    switch (step) {
      case "incoming": return reply(await incomingCall(db, form.From ?? "", form.CallSid ?? "", origin));
      case "incoming-key": return reply(await incomingPick(db, form.From ?? "", form.CallSid ?? "", query.get("pick") ?? "", form.Digits ?? "", origin, query.get("lang")));
      // The customer heard the choice of language, and maybe pressed a key.
      case "incoming-go": return reply(await incomingGo(db, form.From ?? "", form.CallSid ?? "", query.get("b") ?? "", langOfKey(form.Digits) ?? query.get("lang"), origin));
      // A key during the greeting: 1 in English, 2 in Spanish. Any other key: from the start.
      case "help-lang": {
        const lang = query.get("lang") === "en" ? "en" : "es";
        const picked = langOfKey(form.Digits);
        return reply(await askForMessage(db, form.From ?? "", picked ?? lang, origin, !picked));
      }
      // An unknown caller who uses Cuadrix: 1 in English, 2 in Spanish.
      case "help-key": {
        const lang = langOfKey(form.Digits);
        return reply(lang ? await askForMessage(db, form.From ?? "", lang, origin) : twiml(HANGUP));
      }
      // The message for Cuadrix is recorded (or they hung up after talking).
      case "message": {
        const lang = query.get("lang") === "en" ? "en" : "es";
        const saved = await saveMessage(db, form, lang);
        if (saved) after(() => handleMessage(db, saved, origin).catch((e) => console.error("phone message failed", e)));
        return reply(twiml(lupeTag(lang, messageWords.thanks[lang]), HANGUP));
      }
      case "owner": return reply(await ownerPickedUp(db, callId, origin));
      case "owner-key": return reply(await ownerReady(db, callId, origin));
      case "customer": return reply(await customerPickedUp(db, callId, origin));
      case "dialed": return reply(await dialFinished(db, callId, form.DialCallStatus ?? "", Number(form.DialCallDuration ?? 0) || 0, origin));
      // Both "the translator stopped" (SessionStatus) and "this phone call is over" (CallStatus).
      case "done":
      {
        const side = query.get("side") === "customer" ? "customer" : "owner";
        const failed = form.SessionStatus === "failed";
        if (failed) console.error("ConversationRelay failed", form.ErrorCode, form.ErrorMessage);
        if (failed && BAD_SETTINGS.has(form.ErrorCode ?? "") && query.get("plain") !== "1") {
          const again = await relayPlain(db, callId, side, origin);
          if (again) return reply(again);
        }
        if (form.SessionStatus || OVER.has(form.CallStatus ?? "")) await endCall(db, callId, side, { origin });
        return reply(failed ? await relayFailed(db, callId, side) : twiml(HANGUP));
      }
      // The number's own "Call status changes": a customer who called in hung up.
      case "status": {
        const known = OVER.has(form.CallStatus ?? "") ? await findBySid(db, form.CallSid ?? "") : null;
        if (known) await endCall(db, known.callId, known.side, { origin });
        return new Response(null, { status: 204 });
      }
      default: return new Response("Not found", { status: 404 });
    }
  } catch (error) {
    console.error("voice step failed", step, error);
    return reply(twiml(HANGUP));
  }
}

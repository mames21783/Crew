import { upgradeWebSocket } from "@vercel/functions";
import { handleRelay } from "@/lib/call-relay";

// The live connection of a translated call (Twilio ConversationRelay). Next.js has no
// WebSocket API of its own, so this uses Vercel's; it only works on Vercel. Whoever
// connects must first show the pass written into that call's own instructions.
//
// 300 seconds is the most every Vercel plan allows. When it runs out Twilio
// reconnects by itself and the call goes on (see MAX_CALL_SECONDS).
export const maxDuration = 300;
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
  return upgradeWebSocket((ws) => handleRelay(ws));
}

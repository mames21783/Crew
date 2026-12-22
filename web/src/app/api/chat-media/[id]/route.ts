import { NextResponse, type NextRequest } from "next/server";
import { getMembership } from "@/lib/data";
import { adminClient } from "@/lib/supabase/admin";
import { CHAT_MEDIA_BUCKET } from "@/lib/inbox";
import { incomingView } from "@/lib/chat-view";
import { getLang } from "@/lib/i18n";
import { synthesize } from "@/lib/speech";
import { logSpeechUsage } from "@/lib/usage";
import { aiLimitReached } from "@/lib/demo-server";

export const maxDuration = 60;

/** Signed links last 50 minutes; the browser keeps the answer for 45, so a chat refresh doesn't restart a voice note. */
const LINK_SECONDS = 50 * 60;
const KEEP_SECONDS = 45 * 60;

const toFile = (url: string) =>
  new NextResponse(null, { status: 302, headers: { Location: url, "Cache-Control": `private, max-age=${KEEP_SECONDS}` } });

/**
 * A voice note, photo or file a customer sent, or the voice note the owner sent (?part=file), or its words read
 * out loud (?part=speech&lang=en, made the first time for each language). Only for this business's own team.
 * Answers with a short-lived link to the private copy.
 */
export async function GET(request: NextRequest, { params }: RouteContext<"/api/chat-media/[id]">) {
  const { id } = await params;
  const part = request.nextUrl.searchParams.get("part") === "speech" ? "speech" : "file";
  const membership = await getMembership();
  if (!membership || !["owner", "office", "support"].includes(membership.role)) return new NextResponse(null, { status: 403 });
  const db = adminClient();
  if (!db) return new NextResponse(null, { status: 503 });
  const { data: msg } = await db.from("messages").select("*")
    .eq("id", id).eq("business_id", membership.business.id).maybeSingle();
  if (!msg) return new NextResponse(null, { status: 404 });
  // Sent voice notes are already in the customer's language: nothing to read out.
  if (part === "speech" && msg.direction !== "in") return new NextResponse(null, { status: 404 });

  let path: string = msg.media_path;
  if (part === "speech") {
    const asked = request.nextUrl.searchParams.get("lang");
    const view = incomingView(msg, asked === "en" || asked === "es" ? asked : await getLang());
    // The language is in the name: a voice made in Spanish is never played for "Hear it in English".
    path = `${msg.business_id}/${msg.conversation_id}/${msg.id}-speech-${view.lang}.mp3`;
    const { data: made } = await db.storage.from(CHAT_MEDIA_BUCKET).createSignedUrl(path, LINK_SECONDS);
    if (made) return toFile(made.signedUrl);
    // Paid: only the owner or office, and never past the safety ceiling.
    if (membership.role === "support") return new NextResponse(null, { status: 403 });
    if (!view.main) return new NextResponse(null, { status: 404 });
    if (await aiLimitReached(membership.business.id)) return new NextResponse(null, { status: 429 });
    const spoken = await synthesize(view.main, view.lang);
    if (!spoken.ok) return new NextResponse(null, { status: spoken.problem === "busy" ? 503 : 502 });
    await logSpeechUsage(membership.business.id, spoken.chars);
    const { error } = await db.storage.from(CHAT_MEDIA_BUCKET).upload(path, spoken.audio, { contentType: spoken.contentType, upsert: true });
    if (error) {
      console.error("speech upload failed", error.message);
      return new NextResponse(spoken.audio, { headers: { "Content-Type": spoken.contentType, "Cache-Control": "private, no-store" } });
    }
  }
  if (!path) return new NextResponse(null, { status: 404 });
  const { data: signed, error } = await db.storage.from(CHAT_MEDIA_BUCKET).createSignedUrl(path, LINK_SECONDS);
  if (error || !signed) return new NextResponse(null, { status: 404 });
  return toFile(signed.signedUrl);
}

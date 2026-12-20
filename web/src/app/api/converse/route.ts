import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMembership } from "@/lib/data";
import { MAX_AUDIO_BYTES, transcribe } from "@/lib/voice";
import { logVoiceUsage } from "@/lib/usage";
import { demoAiLimitReached } from "@/lib/demo-server";
import { translateSpoken } from "@/lib/conversation";

export const maxDuration = 60;

/**
 * One short piece of a site-visit conversation in, the words and their
 * translation out. The audio is only passed to speech-to-text; it is never kept.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return NextResponse.json({ ok: false, problem: "notAllowed" }, { status: 401 });
  const membership = await getMembership();
  if (!membership || (membership.role !== "owner" && membership.role !== "office")) {
    return NextResponse.json({ ok: false, problem: "notAllowed" }, { status: 403 });
  }
  const businessId = membership.business.id;
  if (await demoAiLimitReached(businessId)) return NextResponse.json({ ok: false, problem: "busy" }, { status: 429 });
  const type = request.headers.get("content-type") ?? "";
  if (!type.startsWith("audio/")) return NextResponse.json({ ok: false, problem: "other" }, { status: 415 });
  const ownerLang = request.nextUrl.searchParams.get("lang") === "en" ? "en" : "es";
  const audio = await request.arrayBuffer();
  if (audio.byteLength === 0) return NextResponse.json({ ok: true, text: "" });
  if (audio.byteLength > MAX_AUDIO_BYTES) return NextResponse.json({ ok: false, problem: "tooLong" }, { status: 413 });
  const heard = await transcribe(audio, type);
  if (!heard.ok) return NextResponse.json(heard, { status: 502 });
  await logVoiceUsage(businessId, heard.seconds);
  if (!heard.text) return NextResponse.json({ ok: true, text: "" });
  const line = await translateSpoken(businessId, heard.text, ownerLang);
  return NextResponse.json({ ok: true, text: heard.text, ...(line ?? {}) });
}

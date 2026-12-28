import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMembership } from "@/lib/data";
import { MAX_AUDIO_BYTES, transcribeAnswer } from "@/lib/voice";
import { logVoiceUsage } from "@/lib/usage";
import { aiLimitReached } from "@/lib/demo-server";

export const maxDuration = 60;

/** The owner's recording in, the words they said out. */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return NextResponse.json({ ok: false, problem: "notAllowed" }, { status: 401 });
  const membership = await getMembership();
  // Anyone on the team may speak a "Report a problem" note; estimates stay with owners and office.
  const forReport = request.nextUrl.searchParams.get("for") === "report";
  if (!membership || (!forReport && membership.role !== "owner" && membership.role !== "office")) {
    return NextResponse.json({ ok: false, problem: "notAllowed" }, { status: 403 });
  }
  if (await aiLimitReached(membership.business.id)) return NextResponse.json({ ok: false, problem: "busy" }, { status: 429 });
  const type = request.headers.get("content-type") ?? "";
  if (!type.startsWith("audio/")) return NextResponse.json({ ok: false, problem: "other" }, { status: 415 });
  const audio = await request.arrayBuffer();
  if (audio.byteLength === 0) return NextResponse.json({ ok: false, problem: "other" }, { status: 400 });
  if (audio.byteLength > MAX_AUDIO_BYTES) return NextResponse.json({ ok: false, problem: "tooLong" }, { status: 413 });
  const result = await transcribeAnswer(audio, type, request.nextUrl.searchParams.get("lang") === "en" ? "en" : "es");
  if (!result.ok) return NextResponse.json(result, { status: 502 });
  await logVoiceUsage(membership.business.id, result.seconds);
  return NextResponse.json({ ok: true, text: result.text });
}

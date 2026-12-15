import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMembership } from "@/lib/data";
import { MAX_AUDIO_BYTES, transcribe } from "@/lib/voice";

export const maxDuration = 60;

/** The owner's recording in, the words they said out. */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return NextResponse.json({ ok: false, problem: "notAllowed" }, { status: 401 });
  const membership = await getMembership();
  if (!membership || (membership.role !== "owner" && membership.role !== "office")) {
    return NextResponse.json({ ok: false, problem: "notAllowed" }, { status: 403 });
  }
  const type = request.headers.get("content-type") ?? "";
  if (!type.startsWith("audio/")) return NextResponse.json({ ok: false, problem: "other" }, { status: 415 });
  const audio = await request.arrayBuffer();
  if (audio.byteLength === 0) return NextResponse.json({ ok: false, problem: "other" }, { status: 400 });
  if (audio.byteLength > MAX_AUDIO_BYTES) return NextResponse.json({ ok: false, problem: "tooLong" }, { status: 413 });
  const result = await transcribe(audio, type);
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}

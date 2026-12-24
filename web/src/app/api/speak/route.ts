import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMembership } from "@/lib/data";
import { aiLimitReached } from "@/lib/demo-server";
import { speakable } from "@/lib/speakable";
import { synthesize } from "@/lib/speech";
import { logSpeechUsage } from "@/lib/usage";

export const maxDuration = 60;

/** Longer than anything said in one go: one piece of a conversation, or one sentence back to the owner. */
const MAX_CHARS = 1500;

/** Words in, a voice saying them out (mp3). Nothing is kept. */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return new NextResponse(null, { status: 401 });
  const membership = await getMembership();
  // Paid, so only the owner or office, and never past the safety ceiling.
  if (!membership || (membership.role !== "owner" && membership.role !== "office")) return new NextResponse(null, { status: 403 });
  if (await aiLimitReached(membership.business.id)) return new NextResponse(null, { status: 429 });
  const body = (await request.json().catch(() => null)) as { text?: unknown; lang?: unknown; lupe?: unknown } | null;
  const lang = body?.lang === "en" || body?.lang === "es" ? body.lang : null;
  const text = typeof body?.text === "string" && lang ? speakable(body.text, lang).trim() : "";
  if (!lang || !text || text.length > MAX_CHARS) return new NextResponse(null, { status: 400 });
  const spoken = await synthesize(text, lang, "mp3", body?.lupe === true);
  if (!spoken.ok) return new NextResponse(null, { status: spoken.problem === "busy" ? 503 : 502 });
  await logSpeechUsage(membership.business.id, spoken.chars);
  return new NextResponse(spoken.audio, { headers: { "Content-Type": spoken.contentType, "Cache-Control": "private, no-store" } });
}

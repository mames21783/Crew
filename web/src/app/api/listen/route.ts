import { NextResponse, type NextRequest } from "next/server";
import { CHAT_MEDIA_BUCKET } from "@/lib/inbox";
import { LISTEN_TABLES, recordingPath, sealed, type ListenLink } from "@/lib/listen";
import { spendCeilingReached } from "@/lib/safety";
import { speakable } from "@/lib/speakable";
import { synthesize, voiceName } from "@/lib/speech";
import { adminClient } from "@/lib/supabase/admin";
import { logSpeechUsage } from "@/lib/usage";

export const maxDuration = 60;

const mp3 = (audio: ArrayBuffer | Blob) =>
  new NextResponse(audio, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, no-store" } });

/**
 * One piece of a customer's page read out loud (mp3), for people who aren't signed in.
 * Only text our own page sealed (lib/listen.ts), made once and kept in the private bucket.
 */
export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (raw.length > 5000) return new NextResponse(null, { status: 413 });
  let body: Record<string, unknown> | null = null;
  try {
    body = JSON.parse(raw);
  } catch { /* refused below */ }
  const { kind, token, lang, text, seal } = body ?? {};
  if ((kind !== "e" && kind !== "i" && kind !== "s" && kind !== "j") || (lang !== "es" && lang !== "en")
    || typeof token !== "string" || typeof text !== "string" || typeof seal !== "string") return new NextResponse(null, { status: 400 });
  const link: ListenLink = { kind, token };
  if (!sealed(link, lang, text, seal)) return new NextResponse(null, { status: 403 });
  const db = adminClient();
  if (!db) return new NextResponse(null, { status: 503 });
  // A deleted estimate's link stops talking too.
  const { data: row } = await db.from(LISTEN_TABLES[kind]).select("business_id").eq("public_token", token).maybeSingle();
  if (!row) return new NextResponse(null, { status: 404 });
  const businessId = row.business_id as string;

  const words = speakable(text, lang);
  if (!words) return new NextResponse(null, { status: 400 });
  const files = db.storage.from(CHAT_MEDIA_BUCKET);
  const path = recordingPath(businessId, voiceName(lang), words);
  const { data: made } = await files.download(path);
  if (made) return mp3(made);

  if (await spendCeilingReached(businessId)) return new NextResponse(null, { status: 429 });
  const spoken = await synthesize(words, lang);
  if (!spoken.ok) return new NextResponse(null, { status: spoken.problem === "busy" ? 503 : 502 });
  await logSpeechUsage(businessId, spoken.chars);
  const { error } = await files.upload(path, spoken.audio, { contentType: spoken.contentType, upsert: true });
  if (error) console.error("listen upload failed", error.message);
  return mp3(spoken.audio);
}

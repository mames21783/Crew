import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { cronAllowed } from "@/lib/cron";
import { publicOrigin } from "@/lib/health";
import { runReminders } from "@/lib/reminders-run";

export const maxDuration = 300;

/** Every morning (web/vercel.json): the automatic WhatsApp reminders owners switched on in Ajustes. */
export async function GET(request: Request) {
  if (!cronAllowed(request)) return NextResponse.json({ ok: false }, { status: 401 });
  const db = adminClient();
  if (!db) return NextResponse.json({ ok: false, problem: "no admin key" }, { status: 503 });
  const result = await runReminders(db, publicOrigin(new URL(request.url).origin));
  return NextResponse.json(result, { status: result.ok ? 200 : 503 });
}

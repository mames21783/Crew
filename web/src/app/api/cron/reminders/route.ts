import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { cronAllowed } from "@/lib/cron";
import { publicOrigin } from "@/lib/health";
import { runReminders } from "@/lib/reminders-run";
import { runPaperworkAlerts } from "@/lib/papers-run";

export const maxDuration = 300;

/**
 * Every morning (web/vercel.json): the automatic WhatsApp reminders owners switched
 * on in Ajustes, and the owner's own warnings about expiring papers.
 */
export async function GET(request: Request) {
  if (!cronAllowed(request)) return NextResponse.json({ ok: false }, { status: 401 });
  const db = adminClient();
  if (!db) return NextResponse.json({ ok: false, problem: "no admin key" }, { status: 503 });
  const origin = publicOrigin(new URL(request.url).origin);
  const result = await runReminders(db, origin);
  const papers = await runPaperworkAlerts(db, origin).catch((e) => {
    console.error("paperwork alerts failed", e);
    return { ok: false as const, problem: "error" };
  });
  return NextResponse.json({ ...result, papers }, { status: result.ok ? 200 : 503 });
}

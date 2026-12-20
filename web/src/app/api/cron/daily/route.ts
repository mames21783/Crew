import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { cronAllowed } from "@/lib/cron";
import { isDemoBusiness } from "@/lib/demo-server";
import { publicOrigin, sendFounderAlert } from "@/lib/health";
import { digestLine, newlyQuiet, type ActivityRow } from "@/lib/health-rules";

export const maxDuration = 60;

/**
 * Every morning: one WhatsApp to Michael, only when something needs him:
 * owners who haven't opened the app in 5+ days (told once per quiet spell),
 * new problem reports and app errors waiting in HQ.
 */
export async function GET(request: Request) {
  if (!cronAllowed(request)) return NextResponse.json({ ok: false }, { status: 401 });
  const db = adminClient();
  if (!db) return NextResponse.json({ ok: false, problem: "no admin key" }, { status: 503 });

  const [{ data: businesses }, activity] = await Promise.all([
    db.from("businesses").select("id, name").limit(5000),
    db.from("business_activity").select("business_id, last_seen_at, quiet_alerted_at").limit(5000),
  ]);
  if (activity.error) return NextResponse.json({ ok: false, problem: "run 0036_app_health.sql" }, { status: 503 });

  // Businesses we haven't seen yet start counting today (nobody is "quiet" on the day this goes live).
  const known = new Set((activity.data ?? []).map((a) => a.business_id as string));
  const unseen = (businesses ?? []).filter((b) => !known.has(b.id as string)).map((b) => ({ business_id: b.id as string }));
  if (unseen.length) await db.from("business_activity").upsert(unseen, { ignoreDuplicates: true });

  const names = new Map((businesses ?? []).map((b) => [b.id as string, b.name as string]));
  const rows: ActivityRow[] = [];
  for (const a of activity.data ?? []) {
    const name = names.get(a.business_id as string);
    if (!name || (await isDemoBusiness(a.business_id as string))) continue;
    rows.push({ business_id: a.business_id as string, name, last_seen_at: a.last_seen_at as string, quiet_alerted_at: (a.quiet_alerted_at as string | null) ?? null });
  }
  const quiet = newlyQuiet(rows);

  const [problems, errors] = await Promise.all([
    db.from("problem_reports").select("id", { count: "exact", head: true }).eq("status", "new").eq("is_demo", false),
    db.from("app_errors").select("id", { count: "exact", head: true }).eq("status", "new"),
  ]);
  const line = digestLine({ quiet, newProblems: problems.count ?? 0, newErrors: errors.count ?? 0 });
  if (!line) return NextResponse.json({ ok: true, sent: false });

  const sent = await sendFounderAlert(line, `${publicOrigin(new URL(request.url).origin)}/founder`);
  if (sent && quiet.length) {
    await db.from("business_activity").update({ quiet_alerted_at: new Date().toISOString() }).in("business_id", quiet.map((q) => q.business_id));
  }
  return NextResponse.json({ ok: true, sent, line });
}

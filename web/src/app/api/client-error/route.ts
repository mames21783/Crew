import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { logAppError } from "@/lib/health";
import { describeDevice, safePath } from "@/lib/problem-rules";
import { siteOrigin } from "@/lib/origin";

/**
 * A crash the browser caught (any page, signed in or not, customer pages too).
 * Same errors are counted, not repeated, so a flood can't fill the table.
 */
export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (raw.length > 12_000) return NextResponse.json({ ok: false }, { status: 413 });
  let body: { message?: unknown; stack?: unknown; path?: unknown; digest?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  // The business, when someone signed in hit it (never sends anyone to /login).
  let businessId: string | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (data?.claims?.sub) {
      const { data: member } = await supabase.from("business_members").select("business_id").eq("user_id", data.claims.sub).limit(1).maybeSingle();
      businessId = (member?.business_id as string | undefined) ?? null;
    }
  } catch { /* not signed in */ }
  const result = await logAppError({
    source: "phone",
    message: String(body.message ?? ""),
    stack: String(body.stack ?? ""),
    path: safePath(body.path),
    digest: String(body.digest ?? ""),
    device: describeDevice(request.headers.get("user-agent")),
    businessId,
  }, await siteOrigin());
  return NextResponse.json({ ok: true, result });
}

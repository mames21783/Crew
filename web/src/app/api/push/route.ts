import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { getLang } from "@/lib/i18n";
import { isDemoEmail } from "@/lib/demo";
import { getSupportSession } from "@/lib/support";
import { PUSH_COOKIE, forgetThisPhone } from "@/lib/push-device";

/**
 * The store app says this phone can get notifications (Apple or Firebase token).
 * Saved for the signed-in person; this phone's sign-out removes it again.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { token?: unknown; platform?: unknown } | null;
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  const platform = body?.platform === "ios" || body?.platform === "android" ? body.platform : null;
  if (!platform || token.length < 10 || token.length > 4096 || !/^[\w\-:.]+$/.test(token)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return NextResponse.json({ ok: false }, { status: 401 });
  // Demo visitors and Michael in admin mode never get the owner's notifications.
  if (isDemoEmail(claims.email as string | undefined) || (await getSupportSession())) return NextResponse.json({ ok: true, skipped: true });
  const db = adminClient();
  if (!db) return NextResponse.json({ ok: false }, { status: 503 });

  const { data: member } = await supabase.from("business_members").select("business_id").eq("user_id", claims.sub).limit(1).maybeSingle();
  // One row per phone: if someone else signed in on this phone before, it is theirs no more.
  const { error } = await db.from("push_devices").upsert({
    token, platform, user_id: claims.sub, business_id: member?.business_id ?? null,
    lang: await getLang(), last_seen_at: new Date().toISOString(),
  }, { onConflict: "token" });
  if (error) {
    console.error("push register failed", error.message);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
  (await cookies()).set(PUSH_COOKIE, token, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 400 * 24 * 3600 });
  return NextResponse.json({ ok: true });
}

/** Notifications turned off for this phone. */
export async function DELETE() {
  await forgetThisPhone();
  return NextResponse.json({ ok: true });
}

import { after, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { getLang } from "@/lib/i18n";
import { isDemoEmail } from "@/lib/demo";
import { getSupportSession } from "@/lib/support";
import { PUSH_COOKIE, forgetThisPhone } from "@/lib/push-device";
import { pushText } from "@/lib/push-rules";
import { pushTestOrigin, sendWeb, webPushKeys } from "@/lib/web-push";
import { readSubscription } from "@/lib/web-push-rules";

/** The key a phone needs to turn on alerts (Cuadrix on the home screen). The proxy only lets signed-in people here. */
export async function GET() {
  const db = adminClient();
  const keys = db ? await webPushKeys(db) : null;
  return NextResponse.json({ key: keys?.public_key }, { headers: { "cache-control": "no-store" } });
}

/**
 * This phone can get notifications: the store app's Apple or Firebase token, or the push
 * address of Cuadrix on the home screen ("web").
 * Saved for the signed-in person; this phone's sign-out removes it again.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { token?: unknown; platform?: unknown; subscription?: unknown; hello?: unknown } | null;
  const web = body?.platform === "web" ? readSubscription(body.subscription, pushTestOrigin) : null;
  const token = web ? web.endpoint : typeof body?.token === "string" ? body.token.trim() : "";
  const platform = web ? "web" : body?.platform === "ios" || body?.platform === "android" ? body.platform : null;
  if (!platform || token.length < 10 || token.length > 4096 || (!web && !/^[\w\-:.]+$/.test(token))) {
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
  const lang = await getLang();
  const jar = await cookies();
  // The browser gave this phone a new address: forget the old one, or it would alert twice.
  const before = jar.get(PUSH_COOKIE)?.value;
  if (web && before && before !== token) await db.from("push_devices").delete().eq("token", before).eq("user_id", claims.sub);
  const { error } = await db.from("push_devices").upsert({
    token, platform, user_id: claims.sub, business_id: member?.business_id ?? null,
    lang, last_seen_at: new Date().toISOString(), ...(web ? { p256dh: web.p256dh, auth_key: web.auth } : {}),
  }, { onConflict: "token" });
  if (error) {
    console.error("push register failed", error.message);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
  jar.set(PUSH_COOKIE, token, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 400 * 24 * 3600 });
  // Just turned on: one alert to this phone, the same way the real ones come.
  if (web && body?.hello === true) {
    after(async () => {
      const keys = await webPushKeys(db);
      if (keys) await sendWeb(keys, web, pushText({ kind: "alertsOn", url: "/home" }, lang));
    });
  }
  return NextResponse.json({ ok: true });
}

/** Notifications turned off for this phone. */
export async function DELETE() {
  await forgetThisPhone();
  return NextResponse.json({ ok: true });
}

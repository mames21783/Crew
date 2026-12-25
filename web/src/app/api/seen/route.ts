import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { markSeen } from "@/lib/health";
import { isDemoEmail } from "@/lib/demo";
import { rememberOwnerLang } from "@/lib/owner-lang";
import { getSupportSession } from "@/lib/support";

/** The app was opened (at most once an hour per phone). Feeds the quiet-owner alert, and keeps the language they use it in. */
export async function POST() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return NextResponse.json({ ok: false }, { status: 401 });
  // Demo visitors and Michael in admin mode don't count as the owner using the app.
  if (isDemoEmail(claims.email as string | undefined) || (await getSupportSession())) return NextResponse.json({ ok: true, skipped: true });
  const { data: member } = await supabase.from("business_members").select("business_id").eq("user_id", claims.sub).limit(1).maybeSingle();
  if (member?.business_id) await Promise.all([markSeen(member.business_id as string), rememberOwnerLang()]);
  return NextResponse.json({ ok: true });
}

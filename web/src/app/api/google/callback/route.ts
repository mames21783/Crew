import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { getMembership, getViewer } from "@/lib/data";
import { exchangeCode, GoogleError, listLocations, revoke, sealToken } from "@/lib/google";
import { reviewsVisible } from "@/lib/google-reviews";
import { siteOrigin } from "@/lib/origin";
import { adminClient } from "@/lib/supabase/admin";

const OAUTH_COOKIE = "g_oauth";

function same(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Google sends the owner back here after they agree (or cancel). */
export async function GET(req: NextRequest) {
  const origin = await siteOrigin();
  const back = (q: string) => NextResponse.redirect(`${origin}/reviews?${q}`);
  const jar = await cookies();
  const saved = jar.get(OAUTH_COOKIE)?.value ?? "";
  jar.delete({ name: OAUTH_COOKIE, path: "/api/google" });

  const membership = await getMembership();
  if (!membership) return NextResponse.redirect(`${origin}/login`);
  if (membership.role !== "owner" && membership.role !== "office") return back("e=support");
  if (!(await reviewsVisible()).visible) return NextResponse.redirect(`${origin}/settings`);

  const params = req.nextUrl.searchParams;
  const [state, businessId] = saved.split(".");
  if (!state || !same(state, params.get("state") ?? "") || businessId !== membership.business.id) return back("e=cancelled");
  const code = params.get("code");
  if (!code || params.get("error")) return back("e=cancelled");

  const db = adminClient();
  if (!db) return back("e=other");
  let refreshToken = "";
  try {
    const tokens = await exchangeCode(code, `${origin}/api/google/callback`);
    refreshToken = tokens.refreshToken;
    const locations = await listLocations(tokens.accessToken);
    if (!locations.length) {
      await revoke(refreshToken);
      return back("e=no_profile");
    }
    const only = locations.length === 1 ? locations[0] : null;
    const viewer = await getViewer();
    const { error } = await db.from("google_connections").upsert({
      business_id: membership.business.id,
      refresh_token_enc: sealToken(refreshToken),
      account_name: only?.account ?? "",
      location_name: only?.name ?? "",
      location_title: only?.title ?? "",
      connected_by: viewer.id,
      updated_at: new Date().toISOString(),
    }, { onConflict: "business_id" });
    if (error) throw new Error(error.message);
    return back(only ? "ok=connected" : "pick=1");
  } catch (e) {
    console.error("google callback failed", e instanceof Error ? e.message : e);
    if (refreshToken) await revoke(refreshToken);
    return back(`e=${e instanceof GoogleError ? e.problem : "other"}`);
  }
}

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getMembership } from "@/lib/data";
import { consentUrl, googleConfigured } from "@/lib/google";
import { reviewsVisible } from "@/lib/google-reviews";
import { siteOrigin } from "@/lib/origin";

const OAUTH_COOKIE = "g_oauth";

/** Owner tapped "Connect with Google": send them to Google's consent screen. */
export async function GET() {
  const origin = await siteOrigin();
  const membership = await getMembership();
  if (!membership) return NextResponse.redirect(`${origin}/login`);
  if (membership.role !== "owner" && membership.role !== "office") return NextResponse.redirect(`${origin}/reviews?e=support`);
  const { visible, demo } = await reviewsVisible();
  if (!visible || demo || !googleConfigured) return NextResponse.redirect(`${origin}/settings`);
  const state = randomBytes(24).toString("base64url");
  (await cookies()).set(OAUTH_COOKIE, `${state}.${membership.business.id}`, {
    httpOnly: true, sameSite: "lax", secure: origin.startsWith("https:"), path: "/api/google", maxAge: 600,
  });
  return NextResponse.redirect(consentUrl(`${origin}/api/google/callback`, state));
}

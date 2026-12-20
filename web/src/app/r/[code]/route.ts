import { cookies } from "next/headers";
import { REF_COOKIE } from "@/lib/referrals";
import { siteOrigin } from "@/lib/origin";

/** A friend's share link: remember who sent them, then go sign up. */
export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  const origin = await siteOrigin();
  if (clean.length >= 6) {
    (await cookies()).set(REF_COOKIE, clean, { maxAge: 60 * 60 * 24 * 60, httpOnly: true, sameSite: "lax", secure: true, path: "/" });
  }
  return Response.redirect(`${origin}/login`, 303);
}

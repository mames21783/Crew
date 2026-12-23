import { type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { isDemoEmail } from "@/lib/demo";
import { LANG_COOKIE } from "@/lib/i18n";
import { START_COOKIE, packStart, startNames } from "@/lib/start";

/** A new owner's own link: keeps their names and language, then shows the welcome page. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const jar = await cookies();
  const names = startNames(params.get("dueno"), params.get("negocio"));
  const keep = { path: "/", sameSite: "lax" as const, maxAge: 60 * 60 * 24 * 60 };
  if (names.owner || names.business) jar.set(START_COOKIE, packStart(names), { ...keep, httpOnly: true });
  const lang = params.get("lang");
  if (lang === "es" || lang === "en") jar.set(LANG_COOKIE, lang, { ...keep, maxAge: 60 * 60 * 24 * 365 });

  // Someone who tried the demo on this phone would land in the demo again instead of their own account.
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (isDemoEmail(data?.claims?.email as string | undefined)) await supabase.auth.signOut({ scope: "local" });

  return new Response(null, { status: 303, headers: { Location: params.has("preview") ? "/empezar?preview=1" : "/empezar" } });
}

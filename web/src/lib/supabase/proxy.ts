import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isConfigured, supabaseKey, supabaseUrl } from "@/lib/env";
import { isDemoEmail } from "@/lib/demo";
import { safeNext } from "@/lib/next-path";

/** Pages anyone can open without signing in. */
const PUBLIC_PATHS = ["/login", "/hola", "/empezar", "/auth", "/setup", "/e", "/i", "/s", "/j", "/r", "/unirse", "/privacy", "/terms", "/cambiate", "/switch", "/cita", "/book", "/api/stripe", "/api/twilio", "/api/cron", "/api/client-error", "/api/listen", "/demo"];

export async function updateSession(request: NextRequest) {
  try {
    return await refreshAndGuard(request);
  } catch (error) {
    // Never show a bare "Internal Server Error": explain on the setup page.
    console.error("Supabase session check failed", error);
    if (request.nextUrl.pathname.startsWith("/setup")) return NextResponse.next({ request });
    return NextResponse.redirect(new URL("/setup?problem=connect", request.url));
  }
}

async function refreshAndGuard(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // If Supabase sends a sign-in link to the wrong page (for example the
  // home page, when the callback address isn't allow-listed), pass it on.
  const params = request.nextUrl.searchParams;
  if (path !== "/auth/callback" && (params.has("code") || params.has("token_hash") || params.has("error_code"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/callback";
    return NextResponse.redirect(url);
  }
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(p + "/"));

  if (!isConfigured) {
    // No database keys yet: show the setup page instead of crashing.
    if (isPublic) return NextResponse.next({ request });
    return NextResponse.redirect(new URL("/setup", request.url));
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
        Object.entries(headers ?? {}).forEach(([key, value]) =>
          supabaseResponse.headers.set(key, value),
        );
      },
    },
  });

  // Do not put code between createServerClient and getClaims().
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  /** A redirect must carry a refreshed sign-in too. */
  const withCookies = (redirect: NextResponse) => {
    supabaseResponse.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  };

  if (!signedIn && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    // Remember the link they opened (from WhatsApp, for example), to open it after they sign in.
    const next = request.method === "GET" ? safeNext(path + request.nextUrl.search) : null;
    if (next) url.searchParams.set("next", next);
    return withCookies(NextResponse.redirect(url));
  }

  // A link about the owner's own business (?link=1) opened in the demo or in admin mode would show
  // the other business's report or papers as if they were theirs, so say which account this is first.
  if (signedIn && params.get("link") === "1" && request.method === "GET"
    && (isDemoEmail(data?.claims?.email as string | undefined) || request.cookies.has("cuadrix_support"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/other-account";
    url.search = "";
    url.searchParams.set("next", safeNext(path + request.nextUrl.search) ?? "/home");
    return withCookies(NextResponse.redirect(url));
  }

  return supabaseResponse;
}

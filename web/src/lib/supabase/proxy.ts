import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isConfigured, supabaseKey, supabaseUrl } from "@/lib/env";

/** Pages anyone can open without signing in. */
const PUBLIC_PATHS = ["/login", "/auth", "/setup", "/e", "/i", "/s", "/r", "/unirse", "/privacy", "/cambiate", "/switch", "/api/stripe", "/api/twilio", "/api/cron", "/api/client-error", "/demo"];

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
  // Google's own sign-in (Google reviews) also comes back with ?code=: leave that one alone.
  if (path !== "/auth/callback" && path !== "/api/google/callback" && (params.has("code") || params.has("token_hash") || params.has("error_code"))) {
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

  if (!signedIn && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    const redirect = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }

  return supabaseResponse;
}

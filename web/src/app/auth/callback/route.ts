import { type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Redirect within this site, keeping the address the person actually used. */
function goTo(path: string) {
  return new Response(null, { status: 303, headers: { Location: path } });
}

// The sign-in link in the email lands here and finishes signing in.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return goTo("/home");
    console.error("Sign-in link failed", error.message);
  }
  return goTo("/login");
}

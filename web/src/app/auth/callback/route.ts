import { type NextRequest } from "next/server";
import { cookies } from "next/headers";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { NEXT_COOKIE, safeNext, withNext } from "@/lib/next-path";

/** Redirect within this site, keeping the address the person actually used. */
function goTo(path: string) {
  return new Response(null, { status: 303, headers: { Location: path } });
}

const OTP_TYPES: EmailOtpType[] = ["magiclink", "signup", "email", "invite", "recovery", "email_change"];

// The sign-in link in the email lands here and finishes signing in.
// Handles both link styles Supabase can send: ?code=… and ?token_hash=…&type=…
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;

  // The screen they were opening when they were asked to sign in (kept by the sign-in page).
  const store = await cookies();
  const next = safeNext(store.get(NEXT_COOKIE)?.value);
  const done = () => {
    store.delete(NEXT_COOKIE);
    return goTo(next ?? "/home");
  };

  if (params.get("error") || params.get("error_code")) {
    console.error("Sign-in link refused", params.get("error_code"), params.get("error_description"));
    return goTo(withNext("/login?error=link", next));
  }

  const supabase = await createClient();
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return done();
    console.error("Sign-in link failed", error.message);
    // The link only works in the browser that asked for it (it keeps a secret there).
    if (error.code === "pkce_code_verifier_not_found") return goTo(withNext("/login?error=browser", next));
  } else if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return done();
    console.error("Sign-in link failed", error.message);
  }
  return goTo(withNext("/login?error=link", next));
}

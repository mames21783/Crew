import { type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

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

  if (params.get("error") || params.get("error_code")) {
    console.error("Sign-in link refused", params.get("error_code"), params.get("error_description"));
    return goTo("/login?error=link");
  }

  const supabase = await createClient();
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return goTo("/home");
    console.error("Sign-in link failed", error.message);
    // The link only works in the browser that asked for it (it keeps a secret there).
    if (error.code === "pkce_code_verifier_not_found") return goTo("/login?error=browser");
  } else if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return goTo("/home");
    console.error("Sign-in link failed", error.message);
  }
  return goTo("/login?error=link");
}

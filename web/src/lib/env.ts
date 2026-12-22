/**
 * Clean up a value pasted into Vercel: drop spaces, surrounding quotes,
 * and a leading "NAME=" if the whole line was pasted as the value.
 */
export function clean(raw: string | undefined, name: string): string {
  let v = (raw ?? "").trim();
  if (v.startsWith(`${name}=`)) v = v.slice(name.length + 1).trim();
  v = v.replace(/^["']+|["']+$/g, "").trim();
  return v;
}

// These must be read with their full names so Next.js can build them in.
const rawUrl = clean(process.env.NEXT_PUBLIC_SUPABASE_URL, "NEXT_PUBLIC_SUPABASE_URL");
const rawKey = clean(
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
);

/** What's wrong with the Supabase settings, if anything. Shown on /setup. */
export type SetupProblem = "url-missing" | "url-invalid" | "key-missing";

function check(): SetupProblem[] {
  const problems: SetupProblem[] = [];
  if (!rawUrl) problems.push("url-missing");
  else {
    try {
      const u = new URL(rawUrl);
      if (u.protocol !== "https:" && u.protocol !== "http:") problems.push("url-invalid");
    } catch {
      problems.push("url-invalid");
    }
  }
  if (!rawKey) problems.push("key-missing");
  return problems;
}

export const setupProblems = check();

/** True once valid Supabase keys are in the environment. */
export const isConfigured = setupProblems.length === 0;

// Trailing slashes break Supabase's API paths.
export const supabaseUrl = isConfigured ? rawUrl.replace(/\/+$/, "") : "";
export const supabaseKey = isConfigured ? rawKey : "";

/** How the sign-in code is sent: email, text message, or WhatsApp (both through Twilio Verify). */
export type LoginMethod = "email" | "phone" | "whatsapp";

const LOGIN_METHODS: LoginMethod[] = ["email", "phone", "whatsapp"];

/** From NEXT_PUBLIC_LOGIN_METHODS, e.g. "email,phone" or "email,phone,whatsapp". */
export const loginMethods: LoginMethod[] = (() => {
  const raw = clean(process.env.NEXT_PUBLIC_LOGIN_METHODS, "NEXT_PUBLIC_LOGIN_METHODS") || "email";
  const picked = raw
    .split(",")
    .map((m) => m.trim().toLowerCase())
    .filter((m, i, all): m is LoginMethod => LOGIN_METHODS.includes(m as LoginMethod) && all.indexOf(m) === i);
  return picked.length ? picked : ["email"];
})();

/** True when codes can go to a cell phone (by text or WhatsApp). */
export const phoneLoginOn = loginMethods.some((m) => m !== "email");

/**
 * Cloudflare Turnstile site key (public) for the robot check on sign-in. Empty = no check.
 * Set it, and see the check work, before turning on CAPTCHA protection in Supabase:
 * once that's on, Supabase refuses every code request without a token.
 */
export const robotCheckKey = clean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY, "NEXT_PUBLIC_TURNSTILE_SITE_KEY");

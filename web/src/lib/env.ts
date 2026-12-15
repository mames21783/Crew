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

export type LoginMethod = "email" | "phone";

export const loginMethods: LoginMethod[] = (() => {
  const raw = (process.env.NEXT_PUBLIC_LOGIN_METHODS ?? "email")
    .split(",")
    .map((m) => m.trim())
    .filter((m): m is LoginMethod => m === "email" || m === "phone");
  return raw.length ? raw : ["email"];
})();

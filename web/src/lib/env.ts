export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** True once the Supabase keys have been added to the environment. */
export const isConfigured = Boolean(supabaseUrl && supabaseKey);

export type LoginMethod = "email" | "phone";

export const loginMethods: LoginMethod[] = (() => {
  const raw = (process.env.NEXT_PUBLIC_LOGIN_METHODS ?? "email")
    .split(",")
    .map((m) => m.trim())
    .filter((m): m is LoginMethod => m === "email" || m === "phone");
  return raw.length ? raw : ["email"];
})();

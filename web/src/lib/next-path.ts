// A link opened while signed out (or in the wrong account) is remembered, so the owner
// lands on it right after signing in. Only this site's own screens are allowed.

/** Keeps the screen to open while the person goes to their email for the sign-in link. */
export const NEXT_COOKIE = "cx-next";
/** On links Cuadrix sends to owners about their own business (?link=1), so a demo never answers for the real one. */
export const OWNER_LINK = "link=1";

/** Never a place to land after signing in. */
const NOT_SCREENS = ["/login", "/auth", "/setup", "/api", "/demo", "/onboarding", "/other-account", "/hola", "/empezar"];

/** The screen to open, as a path on this site, or null if it isn't one. */
export function safeNext(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("/") || value.length > 500) return null;
  let url: URL;
  try {
    url = new URL(value, "https://own.invalid");
  } catch {
    return null;
  }
  // "//other.site" and "/\other.site" leave this site.
  if (url.origin !== "https://own.invalid" || url.pathname.startsWith("//")) return null;
  if (NOT_SCREENS.some((p) => url.pathname === p || url.pathname.startsWith(p + "/"))) return null;
  url.searchParams.delete("link");
  url.searchParams.delete("_rsc");
  if (url.pathname === "/" || (url.pathname === "/home" && !url.search)) return null;
  return url.pathname + url.search;
}

/** An address that carries the screen to open afterwards, when there is one. */
export function withNext(path: string, next: string | null): string {
  return next ? `${path}${path.includes("?") ? "&" : "?"}next=${encodeURIComponent(next)}` : path;
}

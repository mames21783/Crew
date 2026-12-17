// When a real owner opens the demo on their phone, their own sign-in is put aside, not signed out.
// "Volver a mi cuenta" in the demo banner puts it back, so the demo never logs them out of their account.
// Only the browser's own cookies are moved: nothing is revoked on the server.

/** Cookies that hold the put-aside sign-in start with this. */
export const STASH_PREFIX = "cx-owner.";

type Cookie = { name: string; value: string };

/** Deleted cookies can still be listed with an empty value until the response goes out. */
const present = (cookies: Cookie[]) => cookies.filter((c) => c.value);

/** Supabase's sign-in cookies, including the pieces of a long one (".0", ".1"). */
export function isAuthCookie(name: string): boolean {
  return /^sb-[^.]+-auth-token(\.\d+)?$/.test(name);
}

export function hasStash(cookies: Cookie[]): boolean {
  return present(cookies).some((c) => c.name.startsWith(STASH_PREFIX) && isAuthCookie(c.name.slice(STASH_PREFIX.length)));
}

/** Putting the owner's sign-in aside: copies to make, and sign-in cookies (and any older copy) to remove. */
export function stashPlan(cookies: Cookie[]) {
  return {
    set: present(cookies).filter((c) => isAuthCookie(c.name)).map((c) => ({ name: STASH_PREFIX + c.name, value: c.value })),
    clear: cookies.filter((c) => isAuthCookie(c.name) || c.name.startsWith(STASH_PREFIX)).map((c) => c.name),
  };
}

/** Bringing the owner's sign-in back: cookies to set again, and the copies to remove. */
export function restorePlan(cookies: Cookie[]) {
  const stashed = present(cookies).filter((c) => c.name.startsWith(STASH_PREFIX) && isAuthCookie(c.name.slice(STASH_PREFIX.length)));
  return {
    set: stashed.map((c) => ({ name: c.name.slice(STASH_PREFIX.length), value: c.value })),
    clear: cookies.filter((c) => c.name.startsWith(STASH_PREFIX)).map((c) => c.name),
  };
}

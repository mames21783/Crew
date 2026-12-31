// Where the person has been in the app, so a back arrow can return to the previous screen.
// Pure rules here (tested in trail.test.ts); components/Trail.tsx keeps the list for this tab.

/** One screen. `direct` = the browser's own previous page is the screen before it in the list. */
export type Stop = { url: string; direct: boolean };

const path = (url: string) => url.split(/[?#]/)[0];
const search = (url: string) => (url.includes("?") ? url.slice(url.indexOf("?") + 1).split("#")[0] : "");

/** Screens with back arrows, or that lead to one. Customers' links, sign-in and HQ are left out. */
export function isTracked(url: string): boolean {
  return /^\/(home|today|schedule|hours|team|estimates|customers|messages|money|invoices|expenses|report|settings|plan|referrals|agreement|translator|call|documents|papers|learn|help|import|ai-check|dia|privacy|terms|delete-account)(\/|$)/.test(path(url));
}

/** A form to fill in: going back never reopens it once it's saved or canceled. */
const isForm = (url: string) => /\/(new|edit|recibo)$/.test(path(url));

/** One-time messages ("Saved", an error) aren't shown again on the way back. */
const ONCE = ["nuevo", "saved", "guardado", "updated", "error", "wa", "review", "sent", "bad", "summary", "recibo", "invoice", "stripe", "detail", "billing", "anotar", "correo"];
function withoutNotices(url: string): string {
  const q = new URLSearchParams(search(url));
  ONCE.forEach((k) => q.delete(k));
  const rest = q.toString();
  return path(url) + (rest ? `?${rest}` : "");
}

/** The list after arriving at `url`. */
export function arrive(trail: Stop[], url: string, how: { back?: boolean; popped?: boolean; submitted?: boolean } = {}): Stop[] {
  const here = path(url);
  // Home is the start: nothing before it matters.
  if (here === "/home") return [{ url, direct: false }];
  const top = trail.at(-1);
  if (!top) return [{ url, direct: false }];
  // The same screen with another week, filter or message.
  if (path(top.url) === here) return top.url === url ? trail : [...trail.slice(0, -1), { url, direct: false }];

  if (how.back || how.popped) {
    const at = trail.findLastIndex((s, i) => i < trail.length - 1 && path(s.url) === here);
    // Going to an earlier screen with a link adds to the browser's history, so it's no longer in step.
    if (at >= 0) return [...trail.slice(0, at), { url, direct: Boolean(how.popped) && trail[at].direct }];
  }
  const left = path(top.url);
  const toParent = left.startsWith(`${here}/`);
  const before = trail.at(-2);
  // A form that was saved, canceled or left; or a record that was just deleted.
  if (isForm(top.url) ? how.submitted || toParent || (before && path(before.url) === here) : how.submitted && toParent) {
    const rest = trail.slice(0, -1);
    const last = rest.at(-1);
    return last && path(last.url) === here ? [...rest.slice(0, -1), { url, direct: false }] : [...rest, { url, direct: false }];
  }
  return [...trail, { url, direct: true }].slice(-30);
}

/**
 * Where the back arrow goes. `usual` is the screen's own way back, for when there is no previous
 * screen (opened from a link or a notification). `browser` = the browser's back button does it,
 * which also keeps the place on the page.
 */
export function backFrom(trail: Stop[], here: string, usual: string): { href: string; browser: boolean } {
  const top = trail.at(-1);
  const before = trail.at(-2);
  const own = { href: usual, browser: false };
  // A screen with steps of its own goes back one step first.
  if (!top || !before || path(top.url) !== here || path(usual) === here) return own;
  // Same screen as the usual way back, which may also open the right part of it.
  if (path(before.url) === path(usual) && search(usual) && !search(withoutNotices(before.url))) return own;
  const href = withoutNotices(before.url);
  return { href, browser: top.direct && href === before.url };
}

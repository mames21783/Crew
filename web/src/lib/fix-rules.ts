// The fix Claude opened for a help request, found by the request's id in the pull
// request's text. Kept free of server code so it can be tested.

export const FIX_REPO = "mames21783/crew";

export type PullRequest = {
  number: number; title: string; html_url: string; state: string; merged_at: string | null; body: string | null;
  head: { repo: { full_name: string } | null };
};
export type Fix = { number: number; title: string; url: string; state: "ready" | "live"; cause: string };

export function fixFor(requestId: string, pulls: PullRequest[]): Fix | null {
  const pr = pulls.find((p) =>
    // The repository is public: only branches of our own count, not someone else's copy.
    p.head.repo?.full_name.toLowerCase() === FIX_REPO && (p.state === "open" || p.merged_at)
    && p.body?.includes(`Help request: ${requestId}`));
  if (!pr) return null;
  const cause = pr.body!.replace(/\r/g, "").match(/^## What was wrong\n+([\s\S]*?)(?=\n## |$(?![\s\S]))/m)?.[1].trim() ?? "";
  return { number: pr.number, title: pr.title, url: pr.html_url, state: pr.merged_at ? "live" : "ready", cause: cause.slice(0, 1500) };
}

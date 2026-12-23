import "server-only";
import { FIX_REPO, type PullRequest } from "./fix-rules";

/** The latest pull requests, for HQ. Public, so no key. Empty when GitHub doesn't answer: HQ works without it. */
export async function recentPulls(): Promise<PullRequest[]> {
  try {
    const res = await fetch(`https://api.github.com/repos/${FIX_REPO}/pulls?state=all&sort=created&direction=desc&per_page=60`, {
      headers: { Accept: "application/vnd.github+json" }, next: { revalidate: 120 }, signal: AbortSignal.timeout(4000),
    });
    return res.ok ? ((await res.json()) as PullRequest[]) : [];
  } catch {
    return [];
  }
}

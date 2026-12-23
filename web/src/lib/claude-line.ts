import "server-only";
import { clean } from "./env";
import { goodLineUrl, lineText, type LineRequest } from "./help-rules";

// The direct line: when a request needs a person, it also starts Michael's Claude
// task, which looks for the cause right away. One way only: the key can start
// that one task, and can't read or change anything in Cuadrix.
// Off until both settings are in Vercel (CLAUDE_HELP_LINE_URL and _TOKEN).

/** True when Claude was told. Never throws: the email and HQ have the request either way. */
export async function tellClaude(request: LineRequest): Promise<boolean> {
  const url = clean(process.env.CLAUDE_HELP_LINE_URL, "CLAUDE_HELP_LINE_URL");
  const token = clean(process.env.CLAUDE_HELP_LINE_TOKEN, "CLAUDE_HELP_LINE_TOKEN");
  if (!url || !token) return false;
  if (!goodLineUrl(url, process.env.NODE_ENV !== "production")) {
    console.error("CLAUDE_HELP_LINE_URL isn't a Claude task address");
    return false;
  }
  try {
    // Not retried: a second try could start the same work twice.
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "anthropic-version": "2026-10-21", "Content-Type": "application/json" },
      body: JSON.stringify({ text: lineText(request) }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error("claude line failed", res.status);
    return res.ok;
  } catch (error) {
    console.error("claude line failed", error instanceof Error ? error.name : error);
    return false;
  }
}

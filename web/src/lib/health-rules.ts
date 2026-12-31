// Rules for crash catching, the quiet-owner alert and the Monday summary,
// with no database or network, so they can be tested.
import { createHash } from "node:crypto";

const DAY = 24 * 3600 * 1000;

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

/** Errors that aren't bugs in the app: browser extensions, the person leaving the page, Next.js redirects. */
export function isNoise(message: string, stack = ""): boolean {
  const m = message.trim();
  if (!m) return true;
  if (/^(NEXT_REDIRECT|NEXT_NOT_FOUND|NEXT_HTTP_ERROR_FALLBACK)/.test(m)) return true;
  if (/ResizeObserver loop|^Script error\.?$|AbortError|The operation was aborted|signal is aborted/i.test(m)) return true;
  // Safari's "Load failed" / Chrome's "Failed to fetch" when the phone loses signal or the page closes.
  if (/^(TypeError: )?(Load failed|Failed to fetch|NetworkError when attempting to fetch resource\.?)$/i.test(m)) return true;
  if (/(chrome|moz|safari(-web)?)-extension:\/\//i.test(stack + m)) return true;
  return false;
}

/** The error's words with the parts that change every time (ids, numbers, links) taken out. */
export function normalizeMessage(message: string): string {
  return message
    .replace(/https?:\/\/\S+/g, "<url>")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<id>")
    .replace(/\/([eisj])\/[0-9a-z]{16,}/g, "/$1/<hex>") // a customer's secret link
    .replace(/\b[0-9a-f]{16,}\b/gi, "<hex>")
    .replace(/\d+/g, "#")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}

/** The first line of the stack that names a function, without line numbers (they change on every update). */
export function topFrame(stack: string): string {
  for (const line of stack.split("\n").slice(0, 8)) {
    const at = line.trim().match(/^at ([^\s(]+)/) ?? line.trim().match(/^([^@\s]+)@/);
    if (at && !/^(new|async|Object\.<anonymous>)$/.test(at[1])) return at[1].slice(0, 120);
  }
  return "";
}

/** Same kind of error, same fingerprint. */
export function errorFingerprint(source: string, message: string, stack = ""): string {
  return createHash("sha256").update(`${source}|${normalizeMessage(message)}|${topFrame(stack)}`).digest("hex").slice(0, 32);
}

// ---------------------------------------------------------------------------
// Quiet owners
// ---------------------------------------------------------------------------

export const QUIET_DAYS = 5;

export type ActivityRow = { business_id: string; name: string; last_seen_at: string; quiet_alerted_at: string | null };

/** Owners quiet for 5+ days that Michael hasn't been told about since they last opened the app. */
export function newlyQuiet<T extends ActivityRow>(rows: T[], now = new Date(), days = QUIET_DAYS): (T & { days: number })[] {
  return rows
    .map((r) => ({ ...r, days: Math.floor((now.getTime() - new Date(r.last_seen_at).getTime()) / DAY) }))
    .filter((r) => r.days >= days && (!r.quiet_alerted_at || r.quiet_alerted_at < r.last_seen_at))
    .sort((a, b) => b.days - a.days);
}

/** "Rivera Painting (6 days), Luis Landscaping (9 days)" */
export function quietList(rows: { name: string; days: number }[], max = 5): string {
  const shown = rows.slice(0, max).map((r) => `${r.name} (${r.days} days)`).join(", ");
  return rows.length > max ? `${shown} and ${rows.length - max} more` : shown;
}

/** The one-line daily note to Michael, or "" when there's nothing to say. */
export function digestLine(parts: { quiet: { name: string; days: number }[]; newProblems: number; newErrors: number; backup?: string }): string {
  const out: string[] = [];
  if (parts.backup) out.push(parts.backup);
  if (parts.quiet.length) out.push(`${parts.quiet.length} owner${parts.quiet.length === 1 ? "" : "s"} quiet ${QUIET_DAYS}+ days: ${quietList(parts.quiet)}`);
  if (parts.newProblems) out.push(`${parts.newProblems} new problem report${parts.newProblems === 1 ? "" : "s"}`);
  if (parts.newErrors) out.push(`${parts.newErrors} app error${parts.newErrors === 1 ? "" : "s"} to look at`);
  return out.join(" · ");
}

// ---------------------------------------------------------------------------
// The nightly backup
// ---------------------------------------------------------------------------

export type BackupRun = { saved_at: string; restore_tested_at: string | null; warning: string };

/**
 * What to tell Michael about the nightly backup, or "" when it's fine. The backup runs
 * around 2:23 AM New York and this is checked mid-morning, so a copy older than 20 hours
 * means last night's is missing. This side notices even when GitHub never started the job.
 * No runs at all means the backup hasn't been set up yet.
 */
export function backupTrouble(runs: BackupRun[], now = new Date()): string {
  if (!runs.length) return "";
  const hours = (iso: string) => (now.getTime() - new Date(iso).getTime()) / 3600_000;
  const last = [...runs].sort((a, b) => b.saved_at.localeCompare(a.saved_at))[0];
  if (hours(last.saved_at) > 20) {
    const when = new Date(last.saved_at).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric" });
    return `Last night's backup is missing. The newest copy is from ${when}`;
  }
  // One failed practice restore can be GitHub having a bad night; three days without one is real.
  const tested = runs.some((r) => r.restore_tested_at && hours(r.restore_tested_at) < 72);
  if (!tested) return "The backup is saved, but the practice restore has not passed for 3 days";
  return last.warning;
}

// ---------------------------------------------------------------------------
// The Monday summary
// ---------------------------------------------------------------------------

/** The Monday (New York time) of the week this moment falls in, as YYYY-MM-DD. */
export function weekOf(now = new Date()): string {
  const ny = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const back = (ny.getDay() + 6) % 7; // Monday = 0
  ny.setDate(ny.getDate() - back);
  return `${ny.getFullYear()}-${String(ny.getMonth() + 1).padStart(2, "0")}-${String(ny.getDate()).padStart(2, "0")}`;
}

export type WeekNumbers = { collectedCents: number; owedCents: number; waitingCount: number; waitingCents: number };

/** Nothing happened and nothing is pending: no message (owners shouldn't get "$0, $0, 0"). */
export function worthSending(n: WeekNumbers): boolean {
  return n.collectedCents > 0 || n.owedCents > 0 || n.waitingCount > 0;
}

const money = (cents: number) => `$${Math.round(cents / 100).toLocaleString("en-US")}`;

/** The template's values: 1 name, 2 collected, 3 owed, 4 estimates waiting, 5 link. */
export function weeklyValues(lang: "es" | "en", firstName: string, n: WeekNumbers, link: string): Record<string, string> {
  const waiting = n.waitingCount === 0
    ? (lang === "es" ? "ninguno" : "none")
    : `${n.waitingCount} (${money(n.waitingCents)})`;
  return {
    "1": firstName.trim() || (lang === "es" ? "amigo" : "there"),
    "2": money(n.collectedCents),
    "3": money(n.owedCents),
    "4": waiting,
    "5": link,
  };
}

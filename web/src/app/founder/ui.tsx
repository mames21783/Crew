import { calendarDaysAgo } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { planName, type PlanKey } from "@/config/plans";

// Small building blocks for the founder pages. English, US formats.

export const usd = (cents: number) => formatMoney(cents, "en").replace(/\.00$/, "");
export const usdExact = (cents: number) => formatMoney(cents, "en");

export function shortDate(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit", timeZone: "America/New_York" });
}

export function dateTime(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
}

export function monthLabel(key: string) {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
}

/** The moment this many days ago, as an ISO string (for comparing with database times). */
export function daysAgoIso(days: number) {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

/** "3 days ago", counting New York calendar days: 10 PM last night is "yesterday", not "today". */
export function ago(iso: string | null | undefined) {
  if (!iso) return "never";
  const days = calendarDaysAgo(iso);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 60) return `${days} days ago`;
  return `${Math.floor(days / 30)} months ago`;
}

export function Stat({ label, value, sub, tone = "ink", href }: { label: string; value: string; sub?: string; tone?: "ink" | "good" | "bad" | "warn"; href?: string }) {
  const color = tone === "good" ? "text-brand" : tone === "bad" ? "text-red-700" : tone === "warn" ? "text-amber-700" : "text-ink";
  const body = (
    <>
      <p className="text-[11.5px] font-semibold tracking-wide text-muted uppercase">{label}</p>
      <p className={`mt-0.5 text-2xl font-extrabold tracking-tight tabular-nums ${color}`}>{value}</p>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </>
  );
  return href ? (
    <a href={href} className="card block active:bg-gray-50">{body}</a>
  ) : (
    <div className="card">{body}</div>
  );
}

const STATUS_STYLE: Record<string, string> = {
  pilot: "bg-gray-100 text-gray-700",
  comped: "bg-violet-100 text-violet-800",
  active: "bg-brand-light text-brand-dark",
  trialing: "bg-brand-light text-brand-dark",
  past_due: "bg-red-100 text-red-800",
  unpaid: "bg-red-100 text-red-800",
  canceled: "bg-gray-100 text-gray-500",
  incomplete: "bg-amber-100 text-amber-800",
};

export function PlanBadge({ plan, status }: { plan: string; status: string }) {
  const label = status === "pilot" ? "Pilot" : `${planName(plan as PlanKey, "en")}${status === "active" ? "" : ` · ${status.replace("_", " ")}`}`;
  return <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${STATUS_STYLE[status] ?? "bg-gray-100 text-gray-700"}`}>{label}</span>;
}

/** Plain bars, no chart library: one bar per value, scaled to the largest. */
export function Bars({ items, format }: { items: { label: string; value: number }[]; format: (n: number) => string }) {
  const max = Math.max(1, ...items.map((i) => Math.abs(i.value)));
  return (
    <ul className="space-y-1.5">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-2 text-xs">
          <span className="w-14 shrink-0 text-muted">{i.label}</span>
          <span className="relative h-4 flex-1 rounded bg-gray-100">
            <span
              className={`absolute inset-y-0 left-0 rounded ${i.value < 0 ? "bg-red-400" : "bg-brand"}`}
              style={{ width: `${Math.max(i.value === 0 ? 0 : 2, (Math.abs(i.value) / max) * 100)}%` }}
            />
          </span>
          <span className="w-16 shrink-0 text-right font-semibold tabular-nums">{format(i.value)}</span>
        </li>
      ))}
    </ul>
  );
}

export function Notice({ children, tone = "warn" }: { children: React.ReactNode; tone?: "warn" | "bad" | "good" }) {
  const style = tone === "bad" ? "bg-red-50 text-red-800" : tone === "good" ? "bg-brand-light text-brand-dark" : "bg-amber-50 text-amber-900";
  return <div className={`rounded-xl px-3.5 py-2.5 text-sm font-medium ${style}`}>{children}</div>;
}

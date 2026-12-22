import Link from "next/link";
import { requireFounder } from "@/lib/founder";
import { KeepList } from "../KeepList";
import { setErrorStatus } from "../actions";
import { Notice, ago, dateTime } from "../ui";

// Crashes the app caught by itself, on phones and on the server. One row per
// kind of error with how many times it happened. "Fixed" comes back as New
// if it happens again after an update.

type AppError = {
  id: string;
  source: string;
  message: string;
  stack: string;
  path: string;
  digest: string;
  device: string;
  business_id: string | null;
  count: number;
  status: string;
  first_seen: string;
  last_seen: string;
  businesses: { name: string } | null;
};

const TABS = [
  { key: "new", label: "New" },
  { key: "fixed", label: "Fixed" },
  { key: "ignored", label: "Ignored" },
];

export default async function ErrorsPage({ searchParams }: PageProps<"/founder/errors">) {
  const { db } = await requireFounder();
  if (!db) return null;
  const { status: raw } = await searchParams;
  const status = TABS.some((t) => t.key === raw) ? (raw as string) : "new";
  const { data, error } = await db
    .from("app_errors")
    .select("id, source, message, stack, path, digest, device, business_id, count, status, first_seen, last_seen, businesses (name)")
    .eq("status", status)
    .order("last_seen", { ascending: false })
    .limit(200);
  const errors = (data ?? []) as unknown as AppError[];

  return (
    <main className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <Link key={t.key} href={`/founder/errors?status=${t.key}`}
            className={`rounded-full px-3 py-1 text-sm font-semibold ${t.key === status ? "bg-ink text-white" : "bg-white text-ink"}`}>
            {t.label}
          </Link>
        ))}
      </div>
      {error && <Notice>App errors appear after you run 0036_app_health.sql in Supabase.</Notice>}
      <p className="text-xs text-muted">
        Crashes the app caught by itself, on phones and on the server, even when nobody reported them. The same error is counted, not repeated.
        You get a WhatsApp for a new one (3 a day at most). Times are New York time.
      </p>
      {errors.length === 0 ? (
        <p className="card text-sm text-muted">{status === "new" ? "No new errors. 🎉" : "Nothing here."}</p>
      ) : (
        <KeepList key={status} testId="error-list" items={errors.map((e) => ({
          id: e.id, testId: "error-item", className: "card space-y-2", node: (
            <>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${e.source === "server" ? "bg-purple-100 text-purple-900" : "bg-sky-100 text-sky-900"}`}>
                  {e.source === "server" ? "Server" : "Phone"}
                </span>
                <span className="text-sm font-bold">{e.count}×</span>
                <span className="text-xs text-muted">last {ago(e.last_seen)} ({dateTime(e.last_seen)}) · first {dateTime(e.first_seen)}</span>
              </div>
              <p className="font-mono text-[13px] break-words">{e.message || "(no message)"}</p>
              <dl className="grid grid-cols-[5rem_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-xs">
                <dt className="text-muted">Screen</dt>
                <dd className="font-mono break-words">{e.path || "—"}</dd>
                <dt className="text-muted">Device</dt>
                <dd>{e.device || "—"}</dd>
                <dt className="text-muted">Owner</dt>
                <dd>{e.business_id ? <Link href={`/founder/owners/${e.business_id}`} className="font-semibold text-brand">{e.businesses?.name ?? "Business"}</Link> : "—"}</dd>
                {e.digest && (<><dt className="text-muted">Digest</dt><dd className="font-mono">{e.digest}</dd></>)}
              </dl>
              {e.stack && (
                <details className="text-xs">
                  <summary className="cursor-pointer font-semibold text-muted">Technical details</summary>
                  <pre className="mt-1 max-h-60 overflow-auto rounded-lg bg-gray-50 p-2 whitespace-pre-wrap">{e.stack}</pre>
                </details>
              )}
              <form action={setErrorStatus} className="flex flex-wrap gap-2">
                <input type="hidden" name="$id" value={e.id} />
                {e.status !== "fixed" && <button name="status" value="fixed" className="f-btn">✅ Fixed</button>}
                {e.status !== "ignored" && <button name="status" value="ignored" className="f-btn-light">Ignore (not a bug)</button>}
                {e.status !== "new" && <button name="status" value="new" className="f-btn-light">Back to New</button>}
              </form>
            </>
          ),
        }))} />
      )}
    </main>
  );
}

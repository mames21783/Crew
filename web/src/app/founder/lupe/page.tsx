import Link from "next/link";
import { requireFounder } from "@/lib/founder";
import { Notice, dateTime } from "../ui";

// What owners ask Lupe, the automatic helper, and what Lupe answers, newest first, so
// Michael can check the answers and see what owners struggle with.

type Row = {
  id: string; business_id: string | null; is_demo: boolean; question: string; answer: string; question_en: string; answer_en: string;
  reason: string; status: string; page_path: string; app_lang: string; cost_micros: number; created_at: string; businesses: { name: string } | null;
};

const TABS = [
  { key: "all", label: "All" },
  { key: "answered", label: "Answered" },
  { key: "solved", label: "Solved it" },
  { key: "person", label: "Went to you" },
  { key: "asked", label: "Asked back" },
];
const BADGE: Record<string, string> = { answered: "bg-gray-300 text-ink", solved: "bg-brand text-white", person: "bg-amber-500 text-white", asked: "bg-amber-100 text-amber-900" };
const REASON: Record<string, string> = {
  bug: "something seems broken", billing: "billing or refund", account: "their account", legal: "legal or tax", upset: "they're upset",
  asked_for_person: "they asked for a person", not_sure: "Lupe wasn't sure",
};

export default async function LupePage({ searchParams }: PageProps<"/founder/lupe">) {
  const { db } = await requireFounder();
  if (!db) return null;
  const { status: raw } = await searchParams;
  const status = TABS.some((t) => t.key === raw) ? (raw as string) : "all";
  const { since } = lastMonth();
  let list = db.from("help_answers").select("*, businesses (name)").order("created_at", { ascending: false }).limit(200);
  if (status !== "all") list = list.eq("status", status);
  const count = (s?: string) => {
    const q = db.from("help_answers").select("id", { count: "exact", head: true }).eq("is_demo", false).neq("status", "asked").gte("created_at", since);
    return s ? q.eq("status", s) : q;
  };
  const [{ data, error }, all, solved, person] = await Promise.all([list, count(), count("solved"), count("person")]);
  const rows = (data ?? []) as unknown as Row[];
  const paid = rows.filter((r) => r.cost_micros > 0);
  const average = paid.length ? paid.reduce((sum, r) => sum + r.cost_micros, 0) / paid.length / 10_000 : null;

  return (
    <main className="space-y-4">
      <p className="text-sm text-muted">
        Lupe is the automatic helper behind the Help button. If an answer here is wrong, tell Claude: the facts Lupe uses are easy to correct.
      </p>
      {error ? <Notice>Lupe&apos;s answers appear after database update 0058 runs.</Notice> : (
        <p className="card text-[15px] font-semibold">
          Last 30 days, without demos: {all.count ?? 0} questions, {solved.count ?? 0} marked solved, {person.count ?? 0} passed to you
          {average !== null && <span className="font-normal text-muted"> · about {average.toFixed(1)}¢ each, before voice and the English copy</span>}
        </p>
      )}
      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <Link key={t.key} href={`/founder/lupe?status=${t.key}`}
            className={`rounded-full px-3 py-1 text-sm font-semibold ${t.key === status ? "bg-ink text-white" : "bg-white text-ink"}`}>
            {t.label}
          </Link>
        ))}
      </div>
      {rows.length === 0 && !error && <p className="card text-sm text-muted">Nothing here yet.</p>}
      <ul className="space-y-3">
        {rows.map((r) => {
          const translated = r.question_en && (r.question_en !== r.question || r.answer_en !== r.answer);
          return (
            <li key={r.id} data-testid="lupe-item" className="card space-y-2">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${BADGE[r.status] ?? ""}`}>{TABS.find((t) => t.key === r.status)?.label ?? r.status}</span>
                {r.business_id && <Link href={`/founder/owners/${r.business_id}`} className="font-bold text-brand">{r.businesses?.name || "Business"}</Link>}
                {r.is_demo && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">demo</span>}
                <span className="text-xs text-muted">{dateTime(r.created_at)} · {r.page_path || "—"}</span>
              </div>
              <p className="text-[15px] font-semibold whitespace-pre-wrap">{r.question_en || r.question}</p>
              {r.answer
                ? <p className="rounded-xl bg-brand-light p-2.5 text-[15px] whitespace-pre-wrap">{r.answer_en || r.answer}</p>
                : <p className="text-sm text-muted">Passed to you: {REASON[r.reason] ?? "needs a person"}.</p>}
              {translated && (
                <details className="text-sm">
                  <summary className="cursor-pointer font-semibold text-muted">What was really said</summary>
                  <p className="mt-1 whitespace-pre-wrap">{r.question}</p>
                  <p className="mt-1 whitespace-pre-wrap text-muted">{r.answer}</p>
                </details>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}

/** Outside the page, so the clock is read once per visit. */
function lastMonth() {
  return { since: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString() };
}

import Link from "next/link";
import type { Dict, Lang } from "@/lib/dictionary";
import { listJobs, listCrew } from "@/lib/jobs";
import { listExpenses } from "@/lib/expenses";
import { listEntries } from "@/lib/timeclock";
import { jobLaborCents } from "@/lib/hours";
import { jobProfit } from "@/lib/profit";
import { formatMoney } from "@/lib/money";
import { addDays, todayIso } from "@/lib/schedule";

/** Tu negocio → profit on the jobs finished in the period: price minus expenses and crew hours. */
export async function JobProfit({ t, lang, from, to }: { t: Dict; lang: Lang; from: Date; to: Date }) {
  const fromDay = from.toISOString().slice(0, 10);
  const jobs = (await listJobs(addDays(fromDay, -120), todayIso()).catch(() => []))
    .filter((j) => j.status === "done" && j.finished_at && new Date(j.finished_at) >= from && new Date(j.finished_at) < to);
  if (!jobs.length) return null;
  const earliest = jobs.reduce((d, j) => (j.day < d ? j.day : d), fromDay);
  const [expenses, entries, crew] = await Promise.all([
    listExpenses({ jobIds: jobs.map((j) => j.id) }).catch(() => []),
    listEntries(new Date(`${earliest}T00:00:00Z`).toISOString(), to.toISOString()).catch(() => []),
    listCrew(true).catch(() => []),
  ]);
  const rates = Object.fromEntries(crew.map((c) => [c.id, c]));
  const rows = jobs.map((j) => {
    const spent = expenses.filter((e) => e.job_id === j.id).reduce((n, e) => n + e.amount_cents, 0);
    const labor = jobLaborCents(entries.filter((e) => e.job_id === j.id), rates, new Date(), entries).cents;
    return { job: j, p: jobProfit(j.quoted_cents, spent, labor) };
  }).sort((a, b) => a.p.profitCents - b.p.profitCents);
  const total = rows.reduce((n, r) => n + r.p.profitCents, 0);
  const price = rows.reduce((n, r) => n + r.p.priceCents, 0);
  const money = (c: number) => formatMoney(c, lang).replace(/\.00$/, "");
  return (
    <section className="card mt-3" data-testid="report-job-profit">
      <h2 className="font-bold">💰 {t.profitReportTitle}</h2>
      <p className="mt-1 text-sm text-muted">{t.profitReportSub}</p>
      <p className="mt-2 text-2xl font-extrabold tracking-tight text-brand">{money(total)}
        {price > 0 && <span className="ml-2 text-sm font-semibold text-muted">{Math.round((total / price) * 100)}%</span>}
      </p>
      <ul className="mt-2 divide-y divide-line text-sm">
        {rows.map(({ job, p }) => (
          <li key={job.id}>
            <Link href={`/schedule/${job.id}`} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1 truncate">{job.title}{job.customer ? ` · ${job.customer.name}` : ""}</span>
              <span className={`font-bold tabular-nums ${p.profitCents < 0 ? "text-red-600" : p.health === "thin" ? "text-amber-700" : "text-brand"}`}>{money(p.profitCents)}</span>
              {p.margin !== null && <span className="w-10 text-right text-xs text-muted">{Math.round(p.margin * 100)}%</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

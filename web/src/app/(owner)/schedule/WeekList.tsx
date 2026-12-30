import Link from "next/link";
import { fill, type Dict, type Lang } from "@/lib/dictionary";
import type { Job } from "@/lib/jobs";
import { formatTime, jobsForDay, weekOf } from "@/lib/schedule";
import { formatDay } from "@/lib/dates";
import { crewColor } from "./MonthGrid";

/** The whole week on one screen: each day, its jobs, and who is going. + adds a job on that day. */
export function WeekList({ monday, today, jobs, crew, t, lang }: {
  monday: string; today: string; jobs: Job[]; crew: { id: string }[]; t: Dict; lang: Lang;
}) {
  return (
    <ol className="card divide-y divide-line p-0" data-testid="week-list">
      {weekOf(monday, lang, today).map((d) => {
        const list = jobsForDay(jobs, d.key);
        return (
          <li key={d.key} className={`flex gap-2 px-2 py-2 ${d.today ? "bg-brand-light/60" : ""}`}>
            <Link href={`/schedule?vista=mes&dia=${d.key}`} className="w-11 shrink-0 text-center">
              <span className="block text-[11px] font-semibold text-muted capitalize">{d.weekday}</span>
              <span className={`mx-auto grid h-8 w-8 place-items-center rounded-full text-lg font-extrabold tabular-nums ${d.today ? "bg-brand text-white" : ""}`}>{d.day}</span>
            </Link>
            <div className="min-w-0 flex-1 space-y-1.5 self-center">
              {list.length === 0 && <p className="text-sm text-muted">{t.dayFree}</p>}
              {list.map((j) => (
                <Link key={j.id} href={`/schedule/${j.id}`} data-testid="week-job" className={`block rounded-xl border-l-4 bg-page px-2.5 py-1.5 active:bg-gray-200 ${j.crew.length ? "border-brand" : "border-amber-400"}`}>
                  <span className="block truncate text-sm font-semibold">{j.title}</span>
                  <span className="block truncate text-xs text-muted">{[formatTime(j.start_time, lang), j.customer?.name].filter(Boolean).join(" · ")}</span>
                  <span className="mt-1 flex flex-wrap gap-1 text-[11px] font-bold">
                    {j.crew.length === 0
                      ? <span className="text-amber-800">{t.jobNobody}</span>
                      : j.crew.map((c) => <span key={c.id} className={`rounded-full px-2 py-0.5 text-white ${crewColor(c.id, crew)}`}>{c.name.split(" ")[0]}</span>)}
                  </span>
                </Link>
              ))}
            </div>
            <Link href={`/schedule/new?dia=${d.key}`} aria-label={fill(t.jobAddOn.replace("{day}", "{n}"), formatDay(d.key, lang))}
              className="grid h-10 w-10 shrink-0 place-items-center self-center rounded-full bg-white text-xl font-bold text-brand shadow-sm active:bg-brand-light">＋</Link>
          </li>
        );
      })}
    </ol>
  );
}

import Link from "next/link";
import type { Lang } from "@/lib/dictionary";
import type { Job } from "@/lib/jobs";
import { jobsForDay, monthGrid } from "@/lib/schedule";

const COLORS = ["bg-sky-600", "bg-violet-600", "bg-orange-600", "bg-pink-600", "bg-teal-600", "bg-indigo-600"];
/** Each person keeps one color, by their place on the team list. */
export function crewColor(id: string, crew: { id: string }[]) {
  const i = crew.findIndex((c) => c.id === id);
  return i < 0 ? "bg-gray-500" : COLORS[i % COLORS.length];
}

/** The month. Under each day: the first letter of everyone working, or "?" when a job has no one yet. */
export function MonthGrid({ month, selected, today, jobs, crew, lang }: {
  month: string; selected: string; today: string; jobs: Job[]; crew: { id: string }[]; lang: Lang;
}) {
  const days = monthGrid(month);
  const names = days.slice(0, 7).map((d) => new Date(`${d}T12:00:00Z`).toLocaleDateString(lang === "es" ? "es-US" : "en-US", { weekday: "short", timeZone: "UTC" }).replace(".", ""));
  return (
    <div className="card p-2" data-testid="month-grid">
      <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-muted capitalize">{names.map((n) => <span key={n}>{n}</span>)}</div>
      <ol className="mt-1 grid grid-cols-7 gap-0.5 text-center">
        {days.map((d) => {
          const list = jobsForDay(jobs, d);
          const people = [...new Map(list.flatMap((j) => j.crew).map((c) => [c.id, c])).values()];
          const open = list.some((j) => j.crew.length === 0);
          const on = d === selected;
          const room = open ? 2 : 3;
          return (
            <li key={d}>
              <Link href={`/schedule?vista=mes&dia=${d}`} aria-current={on ? "date" : undefined}
                className={`flex h-[52px] flex-col items-center rounded-xl pt-1 ${on ? "bg-brand-light ring-2 ring-brand" : "active:bg-page"} ${d.slice(0, 7) === month.slice(0, 7) ? "" : "opacity-40"}`}>
                <span className={`grid h-6 min-w-6 place-items-center rounded-full text-[15px] font-bold tabular-nums ${d === today ? "bg-brand text-white" : ""}`}>{Number(d.slice(8))}</span>
                <span className="mt-0.5 flex justify-center -space-x-0.5">
                  {people.slice(0, room).map((c) => <span key={c.id} className={`grid h-4 w-4 place-items-center rounded-full text-[9px] font-bold text-white ${crewColor(c.id, crew)}`}>{c.name.slice(0, 1).toUpperCase()}</span>)}
                  {open && <span className="grid h-4 w-4 place-items-center rounded-full bg-amber-300 text-[9px] font-bold text-amber-900">?</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

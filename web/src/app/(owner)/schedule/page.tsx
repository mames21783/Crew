import Link from "next/link";
import { requireBusiness } from "@/lib/data";
import { listJobs } from "@/lib/jobs";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import { addDays, isIsoDay, isOnDay, jobsForDay, mondayOf, todayIso, weekOf } from "@/lib/schedule";
import { formatDay } from "@/lib/dates";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/Icons";
import { JobCard } from "./JobCard";

/** Agenda: the week across the top, the chosen day's jobs below. */
export default async function SchedulePage({ searchParams }: PageProps<"/schedule">) {
  await requireBusiness();
  const { t, lang } = await getT();
  const params = await searchParams;
  const today = todayIso();
  const day = typeof params.dia === "string" && isIsoDay(params.dia) ? params.dia : today;
  const monday = mondayOf(day);
  const week = weekOf(monday, lang, today);
  const jobs = await listJobs(monday, addDays(monday, 6));
  const dayJobs = jobsForDay(jobs, day);
  const count = (iso: string) => jobs.filter((j) => j.status !== "canceled" && isOnDay(j, iso)).length;

  return (
    <main className="pb-6">
      <PageHeader title={t.scheduleTitle} backHref="/home" backLabel={t.back}
        action={<Link href={`/schedule/new?dia=${day}`} className="rounded-full bg-brand px-3.5 py-2 text-sm font-bold text-white active:bg-brand-dark">+ {t.jobNew}</Link>} />
      <div className="px-4">
        <div className="flex items-center gap-1">
          <Link href={`/schedule?dia=${addDays(monday, -7)}`} aria-label={t.weekPrev} className="rounded-full p-1.5 text-brand active:bg-black/5">
            <ChevronLeftIcon className="h-5 w-5" />
          </Link>
          <ol className="grid flex-1 grid-cols-7 gap-1 text-center" data-testid="week-strip">
            {week.map((d) => {
              const n = count(d.key);
              const selected = d.key === day;
              return (
                <li key={d.key}>
                  <Link href={`/schedule?dia=${d.key}`} aria-current={selected ? "date" : undefined}
                    className={`block rounded-xl py-1.5 ${selected ? "bg-brand text-white" : d.today ? "bg-brand-light text-brand-dark" : "bg-white"}`}>
                    <span className={`block text-[11px] font-semibold capitalize ${selected ? "opacity-90" : "text-muted"}`}>{d.weekday}</span>
                    <span className="block text-lg font-extrabold tabular-nums">{d.day}</span>
                    <span className={`mx-auto mt-0.5 block h-1.5 w-1.5 rounded-full ${n ? (selected ? "bg-white" : "bg-brand") : "bg-transparent"}`} />
                  </Link>
                </li>
              );
            })}
          </ol>
          <Link href={`/schedule?dia=${addDays(monday, 7)}`} aria-label={t.weekNext} className="rounded-full p-1.5 text-brand active:bg-black/5">
            <ChevronRightIcon className="h-5 w-5" />
          </Link>
        </div>
        <div className="mt-4 flex items-baseline justify-between">
          <h2 className="font-bold first-letter:uppercase">{day === today ? t.todayWord : formatDay(day, lang, "long")}</h2>
          {day !== today && <Link href="/schedule" className="text-sm font-semibold text-brand">{t.todayWord}</Link>}
        </div>
        <div className="mt-2 space-y-2.5">
          {dayJobs.length === 0 ? (
            <div className="card text-center">
              <p className="text-sm text-muted">{t.noJobsDay}</p>
              <Link href={`/schedule/new?dia=${day}`} className="btn-secondary mt-3">{t.jobNew}</Link>
            </div>
          ) : (
            dayJobs.map((job) => <JobCard key={job.id} job={job} day={day} t={t} lang={lang} href={`/schedule/${job.id}`} />)
          )}
        </div>
        <Link href="/hours" className="card mt-4 flex items-center gap-3 active:bg-gray-50">
          <span className="text-xl" aria-hidden="true">⏱️</span>
          <span className="flex-1">
            <span className="block font-semibold">{t.hoursTitle}</span>
            <span className="block text-sm text-muted">{t.hoursSub}</span>
          </span>
          <ChevronRightIcon className="h-5 w-5 text-gray-400" />
        </Link>
        <Link href="/team" className="card mt-4 flex items-center gap-3 active:bg-gray-50">
          <span className="text-xl" aria-hidden="true">👷</span>
          <span className="flex-1">
            <span className="block font-semibold">{t.teamTitle}</span>
            <span className="block text-sm text-muted">{t.teamSub}</span>
          </span>
          <ChevronRightIcon className="h-5 w-5 text-gray-400" />
        </Link>
      </div>
    </main>
  );
}

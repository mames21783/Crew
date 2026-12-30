import Link from "next/link";
import { requireBusiness } from "@/lib/data";
import { listCrew, listJobs } from "@/lib/jobs";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import { addDays, addMonths, isIsoDay, jobsForDay, mondayOf, monthGrid, todayIso } from "@/lib/schedule";
import { formatDay } from "@/lib/dates";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/Icons";
import { JobCard } from "./JobCard";
import { CrewTabs } from "./CrewTabs";
import { WeekList } from "./WeekList";
import { MonthGrid } from "./MonthGrid";

/** Agenda: the whole week with who is going to each job, or the month with the chosen day below. */
export default async function SchedulePage({ searchParams }: PageProps<"/schedule">) {
  await requireBusiness();
  const { t, lang } = await getT();
  const params = await searchParams;
  const today = todayIso();
  const day = typeof params.dia === "string" && isIsoDay(params.dia) ? params.dia : today;
  const byMonth = params.vista === "mes";
  const monday = mondayOf(day);
  const days = byMonth ? monthGrid(day) : [monday, addDays(monday, 6)];
  const view = byMonth ? "vista=mes&" : "";
  const before = byMonth ? addMonths(day, -1) : addDays(day, -7);
  const after = byMonth ? addMonths(day, 1) : addDays(day, 7);
  const [jobs, crew] = await Promise.all([listJobs(days[0], days[days.length - 1]), listCrew(true)]);
  const dayJobs = jobsForDay(jobs, day);
  const locale = lang === "es" ? "es-US" : "en-US";
  const month = new Date(`${day}T12:00:00Z`).toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <main className="pb-6">
      <PageHeader title={t.scheduleTitle} />
      <CrewTabs t={t} at="schedule" />
      <div className="px-4">
        <Link href={`/schedule/new?dia=${day}`} data-testid="schedule-add" className="btn-primary mb-3 w-full">＋ {t.jobNew}{byMonth ? ` · ${day === today ? t.todayWord : formatDay(day, lang)}` : ""}</Link>
        <div className="mb-2 flex justify-center gap-1 text-sm font-bold" data-testid="schedule-view">
          {[{ on: !byMonth, href: `/schedule?dia=${day}`, label: t.viewWeek }, { on: byMonth, href: `/schedule?vista=mes&dia=${day}`, label: t.viewMonth }].map((v) => (
            <Link key={v.label} href={v.href} aria-current={v.on ? "page" : undefined} className={`rounded-full px-4 py-1.5 ${v.on ? "bg-brand-light text-brand-dark" : "text-muted"}`}>{v.label}</Link>
          ))}
        </div>
        <div className="mb-2 flex items-center justify-between">
          <Link href={`/schedule?${view}dia=${before}`} aria-label={byMonth ? t.monthPrev : t.weekPrev} className="rounded-full p-1.5 text-brand active:bg-black/5"><ChevronLeftIcon className="h-5 w-5" /></Link>
          <h2 className="font-bold first-letter:uppercase">{byMonth ? month : `${formatDay(monday, lang)} – ${formatDay(addDays(monday, 6), lang)}`}</h2>
          <Link href={`/schedule?${view}dia=${after}`} aria-label={byMonth ? t.monthNext : t.weekNext} className="rounded-full p-1.5 text-brand active:bg-black/5"><ChevronRightIcon className="h-5 w-5" /></Link>
        </div>
        {!byMonth ? <WeekList monday={monday} today={today} jobs={jobs} crew={crew} t={t} lang={lang} /> : <>
        <MonthGrid month={day} selected={day} today={today} jobs={jobs} crew={crew} lang={lang} />
        <div className="mt-4 flex items-baseline justify-between">
          <h2 className="font-bold first-letter:uppercase">{day === today ? t.todayWord : formatDay(day, lang, "long")}</h2>
          {day !== today && <Link href="/schedule?vista=mes" className="text-sm font-semibold text-brand">{t.todayWord}</Link>}
        </div>
        <div className="mt-2 space-y-2.5">
          {dayJobs.length === 0
            ? <p className="card text-center text-sm text-muted">{t.noJobsDay}</p>
            : dayJobs.map((job) => <JobCard key={job.id} job={job} day={day} t={t} lang={lang} href={`/schedule/${job.id}`} />)}
        </div>
        </>}
      </div>
    </main>
  );
}

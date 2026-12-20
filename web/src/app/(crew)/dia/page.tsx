import { crewJobs, getCrewSelf } from "@/lib/jobs";
import { getT } from "@/lib/i18n";
import { addDays, jobsForDay, todayIso } from "@/lib/schedule";
import { formatDay } from "@/lib/dates";
import { JobCard } from "../../(owner)/schedule/JobCard";
import { ClockButton } from "@/components/ClockButton";
import { myClock } from "@/lib/timeclock";
import { entryHours, formatHours } from "@/lib/hours";
import { formatDayTime } from "@/lib/dates";
import { crewClock } from "./actions";

/** Mi día: what a crew member has today and the next 6 days. */
export default async function CrewDayPage() {
  const self = await getCrewSelf();
  const { t, lang } = await getT();
  const today = todayIso();
  const jobs = await crewJobs(today, addDays(today, 6));
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const first = self?.member?.name.split(" ")[0] ?? "";
  const clock = await myClock(7).catch(() => null);
  const weekHours = clock ? clock.entries.reduce((n, e) => n + entryHours(e), 0) : 0;
  const openJob = clock?.open?.job_id ? jobs.find((j) => j.id === clock.open!.job_id) : null;
  const labels = { clockIn: t.clockIn, clockOut: t.clockOut, locating: t.clockLocating, failed: t.errorGeneric };
  return (
    <main className="space-y-4 px-4 pt-4">
      <h1 className="text-2xl font-bold tracking-tight">{t.crewHello.replace("{name}", first)} 👷</h1>
      {clock && (
        <section className="card space-y-2" data-testid="crew-clock">
          {clock.open ? (
            <p className="text-[15px] font-semibold text-brand-dark">🟢 {t.clockWorkingSince.replace("{time}", formatDayTime(clock.open.clock_in, lang))}{openJob ? ` · ${openJob.title}` : ""}</p>
          ) : (
            <p className="text-[15px] font-semibold text-muted">{t.clockOff}</p>
          )}
          <ClockButton action={crewClock} mode={clock.open ? "out" : "in"} labels={labels}
            job={clock.open ? undefined : jobsForDay(jobs, today).find((j) => j.status !== "done")?.id} />
          <p className="text-xs text-muted">{t.clockWeek.replace("{h}", formatHours(weekHours, lang))} · {t.clockLocationNote}</p>
        </section>
      )}
      {days.map((day) => {
        const list = jobsForDay(jobs, day);
        if (day !== today && list.length === 0) return null;
        return (
          <section key={day} className="space-y-2.5">
            <h2 className="section-title first-letter:uppercase">{day === today ? t.todayWord : formatDay(day, lang, "long")}</h2>
            {list.length === 0 ? (
              <div className="card text-center text-sm text-muted">{t.crewNoJobsToday}</div>
            ) : (
              list.map((job) => <JobCard key={`${day}-${job.id}`} job={job} day={day} t={t} lang={lang} href={`/dia/${job.id}`} />)
            )}
          </section>
        );
      })}
    </main>
  );
}

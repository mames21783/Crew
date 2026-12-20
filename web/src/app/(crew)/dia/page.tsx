import { crewJobs, getCrewSelf } from "@/lib/jobs";
import { getT } from "@/lib/i18n";
import { addDays, jobsForDay, todayIso } from "@/lib/schedule";
import { formatDay } from "@/lib/dates";
import { JobCard } from "../../(owner)/schedule/JobCard";

/** Mi día: what a crew member has today and the next 6 days. */
export default async function CrewDayPage() {
  const self = await getCrewSelf();
  const { t, lang } = await getT();
  const today = todayIso();
  const jobs = await crewJobs(today, addDays(today, 6));
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const first = self?.member?.name.split(" ")[0] ?? "";
  return (
    <main className="space-y-4 px-4 pt-4">
      <h1 className="text-2xl font-bold tracking-tight">{t.crewHello.replace("{name}", first)} 👷</h1>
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

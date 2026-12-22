import Link from "next/link";
import { reportData } from "@/lib/data";
import { formatMoney } from "@/lib/money";
import { buildReport, periodRange } from "@/lib/report";
import { fill, type Dict, type Lang } from "@/lib/dictionary";
import { BUSINESS_TIME_ZONE } from "@/lib/dates";
import { ChevronRightIcon } from "@/components/Icons";
import { listJobs } from "@/lib/jobs";
import { formatTime, isOnDay, jobsForDay } from "@/lib/schedule";

/** Monday to Sunday of this week, in the business's time zone. */
function thisWeek(lang: Lang) {
  const locale = lang === "es" ? "es-US" : "en-US";
  const todayIso = new Date().toLocaleDateString("en-CA", { timeZone: BUSINESS_TIME_ZONE });
  const today = new Date(`${todayIso}T12:00:00Z`);
  const monday = new Date(today);
  monday.setUTCDate(today.getUTCDate() - ((today.getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setUTCDate(monday.getUTCDate() + i);
    return {
      key: d.toISOString().slice(0, 10),
      weekday: d.toLocaleDateString(locale, { weekday: "short", timeZone: "UTC" }).replace(".", ""),
      day: d.getUTCDate(),
      today: d.toISOString().slice(0, 10) === todayIso,
    };
  });
}

/**
 * Laptop only: the right-hand column of Home. Room for the job calendar
 * (coming with scheduling) and this month's numbers from Tu negocio.
 */
export async function HomeSide({ t, lang, showMoney }: { t: Dict; lang: Lang; showMoney: boolean }) {
  const week = thisWeek(lang);
  const jobs = await listJobs(week[0].key, week[6].key).catch(() => []);
  const todayKey = week.find((d) => d.today)?.key ?? week[0].key;
  const todayJobs = jobsForDay(jobs, todayKey);
  const count = (iso: string) => jobs.filter((j) => j.status !== "canceled" && isOnDay(j, iso)).length;
  const report = showMoney ? buildReport(await reportData(periodRange("month").from), "month") : null;
  const money = (cents: number) => formatMoney(cents, lang).replace(/\.00$/, "");

  return (
    <div className="space-y-4">
      <section className="card" data-testid="home-calendar">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">📅 {t.deskCalendar}</h2>
          <Link href="/schedule" className="text-sm font-semibold text-brand">{t.scheduleTitle}</Link>
        </div>
        <ol className="mt-3 grid grid-cols-7 gap-1 text-center">
          {week.map((d) => (
            <li key={d.key}>
              <Link href={`/schedule?dia=${d.key}`} className={`block rounded-xl py-2 ${d.today ? "bg-brand text-white" : "bg-page"}`}>
                <span className={`block text-[11px] font-semibold capitalize ${d.today ? "opacity-90" : "text-muted"}`}>{d.weekday}</span>
                <span className="block text-lg font-extrabold tabular-nums">{d.day}</span>
                <span className={`mx-auto mt-1 block h-1.5 w-1.5 rounded-full ${count(d.key) ? (d.today ? "bg-white" : "bg-brand") : "bg-transparent"}`} />
              </Link>
            </li>
          ))}
        </ol>
        {todayJobs.length === 0 ? (
          <p className="mt-3 text-sm text-muted">{t.homeNoJobsToday}</p>
        ) : (
          <ul className="mt-3 space-y-1.5 text-sm">
            {todayJobs.map((j) => (
              <li key={j.id}>
                <Link href={`/schedule/${j.id}`} className="flex gap-2 rounded-lg px-1 py-0.5 hover:bg-page">
                  <span className="w-16 shrink-0 font-bold tabular-nums">{formatTime(j.start_time, lang) || "—"}</span>
                  <span className="min-w-0 flex-1 truncate">{j.title}{j.crew.length ? ` · 👷 ${j.crew.map((c) => c.name.split(" ")[0]).join(", ")}` : ""}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {report && (
        <section className="card" data-testid="home-report">
          <h2 className="font-bold">📊 {t.deskBusinessMonth}</h2>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-page p-2.5">
              <p className="text-xl font-extrabold tracking-tight text-brand">{money(report.collected)}</p>
              <p className="text-[11.5px] font-semibold text-muted">{t.reportCollected}</p>
            </div>
            <div className="rounded-xl bg-page p-2.5">
              <p className="text-xl font-extrabold tracking-tight text-amber-700">{money(report.owed)}</p>
              <p className="text-[11.5px] font-semibold text-muted">{t.reportOwedNow}</p>
            </div>
          </div>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
            {[[t.reportSent, report.estimatesSent], [t.reportWon, report.estimatesWon], [t.reportWaiting, report.estimatesWaiting]].map(([k, v]) => (
              <div key={k}>
                <dd className="text-lg font-extrabold tabular-nums">{v}</dd>
                <dt className="text-[11px] leading-tight font-semibold text-muted">{k}</dt>
              </div>
            ))}
          </dl>
          {report.closeRate !== null && (
            <p className="mt-3 text-sm font-semibold">🎯 {fill(t.reportCloseRate, Math.round(report.closeRate * 10))}</p>
          )}
          <Link href="/report" className="mt-3 flex items-center gap-1 text-sm font-semibold text-brand">
            {t.deskSeeReport} <ChevronRightIcon className="h-4 w-4" />
          </Link>
        </section>
      )}
    </div>
  );
}

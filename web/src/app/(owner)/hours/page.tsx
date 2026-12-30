import Link from "next/link";
import { FileButton } from "@/components/FileButton";
import { fileLabels } from "@/lib/shopping-labels";
import { requireBusiness } from "@/lib/data";
import { listCrew, listJobs } from "@/lib/jobs";
import { listEntries, openEntries } from "@/lib/timeclock";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/Icons";
import { addDays, isIsoDay, jobsForDay, mondayOf, todayIso, weekOf } from "@/lib/schedule";
import { entryDay, entryHours, formatHours, nyTime, nyToIso, rateCents, summarizeWeek } from "@/lib/hours";
import { formatDay, formatDayTime } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { SupportLocked } from "../SupportLocked";
import { addShift, deleteShift, managerClock } from "./actions";

/** Horas: who's working now, each person's week, overtime and pay, and the payroll file. */
export default async function HoursPage({ searchParams }: PageProps<"/hours">) {
  const { role } = await requireBusiness();
  if (role === "support") return <SupportLocked what="Hours and pay" />;
  const { t, lang } = await getT();
  const params = await searchParams;
  const today = todayIso();
  const monday = mondayOf(typeof params.semana === "string" && isIsoDay(params.semana) ? params.semana : today);
  const week = weekOf(monday, lang, today);
  const [crew, entries, open, jobs] = await Promise.all([
    listCrew(),
    listEntries(nyToIso(monday, "00:00"), nyToIso(addDays(monday, 7), "00:00")),
    openEntries(),
    listJobs(addDays(monday, -60), addDays(monday, 13)),
  ]);
  const jobTitle = (id: string | null) => (id ? jobs.find((j) => j.id === id)?.title ?? "" : "");
  const todayJobs = jobsForDay(jobs, today);
  const summaries = crew.map((c) => ({ c, s: summarizeWeek(c.id, entries, c) }));
  const totalPay = summaries.reduce((n, x) => n + x.s.pay, 0);
  const totalHours = summaries.reduce((n, x) => n + x.s.hours, 0);
  const money = (cents: number) => formatMoney(cents, lang);

  return (
    <main className="pb-6">
      <PageHeader title={t.hoursTitle} backHref="/schedule" backLabel={t.back} />
      <div className="space-y-4 px-4">
        {crew.length === 0 ? (
          <div className="card text-center">
            <p className="text-sm text-muted">{t.hoursNoCrew}</p>
            <Link href="/team" className="btn-secondary mt-3">{t.teamAdd}</Link>
          </div>
        ) : (
          <section className="card" data-testid="hours-now">
            <h2 className="font-bold">🟢 {t.hoursNow}</h2>
            <ul className="mt-2 divide-y divide-line">
              {crew.map((c) => {
                const shiftOpen = open.find((e) => e.crew_member_id === c.id);
                return (
                  <li key={c.id} className="flex items-center gap-2 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{c.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {shiftOpen ? `${t.clockSince} ${formatDayTime(shiftOpen.clock_in, lang)}${shiftOpen.job_id ? ` · ${jobTitle(shiftOpen.job_id)}` : ""}` : t.clockOff}
                        {shiftOpen?.in_lat != null && <> · <a className="text-brand" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${shiftOpen.in_lat},${shiftOpen.in_lng}`}>📍 {t.hoursWhere}</a></>}
                      </span>
                    </span>
                    <form action={managerClock}>
                      <input type="hidden" name="member" value={c.id} />
                      <input type="hidden" name="action" value={shiftOpen ? "out" : "in"} />
                      {!shiftOpen && todayJobs.find((j) => j.crew.some((x) => x.id === c.id)) && (
                        <input type="hidden" name="job" value={todayJobs.find((j) => j.crew.some((x) => x.id === c.id))!.id} />
                      )}
                      <button className={`rounded-full px-3 py-1.5 text-xs font-bold ${shiftOpen ? "bg-red-50 text-red-700" : "bg-brand-light text-brand-dark"}`}>
                        {shiftOpen ? t.clockOut : t.clockIn}
                      </button>
                    </form>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <div className="flex items-center justify-between">
          <Link href={`/hours?semana=${addDays(monday, -7)}`} aria-label={t.weekPrev} className="rounded-full p-1.5 text-brand active:bg-black/5"><ChevronLeftIcon className="h-5 w-5" /></Link>
          <h2 className="font-bold">{formatDay(monday, lang)} – {formatDay(addDays(monday, 6), lang)}</h2>
          <Link href={`/hours?semana=${addDays(monday, 7)}`} aria-label={t.weekNext} className="rounded-full p-1.5 text-brand active:bg-black/5"><ChevronRightIcon className="h-5 w-5" /></Link>
        </div>

        {summaries.length > 0 && (
          <section className="card" data-testid="hours-week">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-page p-2.5">
                <p className="text-xl font-extrabold tracking-tight">{formatHours(totalHours, lang)}</p>
                <p className="text-[11.5px] font-semibold text-muted">{t.hoursTotal}</p>
              </div>
              <div className="rounded-xl bg-page p-2.5">
                <p className="text-xl font-extrabold tracking-tight text-brand">{money(totalPay)}</p>
                <p className="text-[11.5px] font-semibold text-muted">{t.hoursPay}</p>
              </div>
            </div>
            <ul className="mt-3 divide-y divide-line">
              {summaries.map(({ c, s }) => (
                <li key={c.id} className="py-2.5">
                  <div className="flex items-baseline gap-2">
                    <span className="flex-1 font-semibold">{c.name}</span>
                    <span className="font-bold tabular-nums">{formatHours(s.hours, lang)}</span>
                    <span className="w-24 text-right font-bold tabular-nums text-brand">{rateCents(c) ? money(s.pay) : "—"}</span>
                  </div>
                  <ol className="mt-1 grid grid-cols-7 gap-1 text-center text-[11px]">
                    {week.map((d) => (
                      <li key={d.key} className={`rounded-md py-1 ${d.today ? "bg-brand-light" : "bg-page"}`}>
                        <span className="block font-semibold capitalize text-muted">{d.weekday}</span>
                        <span className="block font-bold tabular-nums">{s.byDay[d.key] ? (Math.round(s.byDay[d.key] * 10) / 10).toString() : "·"}</span>
                      </li>
                    ))}
                  </ol>
                  {s.daily && rateCents(c) > 0 && <p className="mt-1 text-xs text-muted" data-testid="hours-daily">{t.hoursDays.replace("{d}", String(s.days)).replace("{rate}", money(rateCents(c)))}</p>}
                  {s.overtime > 0 && <p className="mt-1 text-xs font-semibold text-amber-700">⚠️ {t.hoursOvertime.replace("{h}", formatHours(s.overtime, lang))}{s.daily ? ` ${t.crewDailyNote}` : ""}</p>}
                  {!rateCents(c) && <p className="mt-1 text-xs text-muted">{t.hoursNoRate} <Link href="/team" className="font-semibold text-brand">{t.teamTitle}</Link></p>}
                </li>
              ))}
            </ul>
            <div className="mt-3"><FileButton href={`/hours/csv?semana=${monday}`} fallbackName={`horas-${monday}.csv`} labels={fileLabels(t)} testId="hours-csv" className="btn-secondary w-full">⬇️ {t.hoursExport}</FileButton></div>
            <p className="mt-1 text-xs text-muted">{t.hoursExportHelp}</p>
          </section>
        )}

        {entries.length > 0 && (
          <section id="shifts" className="card scroll-mt-32" data-testid="hours-shifts">
            <h2 className="font-bold">{t.hoursShifts}</h2>
            <ul className="mt-2 divide-y divide-line text-sm">
              {[...entries].reverse().map((e) => (
                <li key={e.id} className="flex items-center gap-2 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{crew.find((c) => c.id === e.crew_member_id)?.name ?? "—"} · {formatDay(entryDay(e), lang)}</span>
                    <span className="block truncate text-xs text-muted">
                      {nyTime(e.clock_in)}–{e.clock_out ? nyTime(e.clock_out) : "…"} · {formatHours(entryHours(e), lang)}{e.job_id ? ` · ${jobTitle(e.job_id)}` : ""}
                      {e.source === "manager" ? ` · ${t.hoursByOwner}` : e.in_lat != null ? " · 📍" : ""}
                    </span>
                  </span>
                  <form action={deleteShift}>
                    <input type="hidden" name="id" value={e.id} />
                    <button className="text-xs font-semibold text-red-600">{t.delete}</button>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        )}

        {crew.length > 0 && (
          <form action={addShift} className="card space-y-3" data-testid="add-shift">
            <h2 className="font-bold">➕ {t.hoursAddShift}</h2>
            <select name="member" className="field-input" aria-label={t.name} required>
              {crew.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {/* The day gets its own row: side by side, a phone cut off the year and AM/PM. */}
            <label className="block"><span className="field-label">{t.hoursPickDay}</span>
              <input name="day" type="date" className="field-input" defaultValue={today} required /></label>
            <div className="grid grid-cols-2 gap-2">
              <label className="min-w-0"><span className="field-label">{t.clockIn}</span>
                <input name="in" type="time" className="field-input" defaultValue="08:00" required /></label>
              <label className="min-w-0"><span className="field-label">{t.clockOut}</span>
                <input name="out" type="time" className="field-input" defaultValue="16:00" required /></label>
            </div>
            <select name="job" className="field-input" aria-label={t.jobsTitle} defaultValue="">
              <option value="">{t.hoursNoJob}</option>
              {jobs.map((j) => <option key={j.id} value={j.id}>{j.title} · {formatDay(j.day, lang)}</option>)}
            </select>
            <button className="btn-secondary w-full">{t.save}</button>
          </form>
        )}
      </div>
    </main>
  );
}

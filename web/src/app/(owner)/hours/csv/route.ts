import { getMembership } from "@/lib/data";
import { listCrew, listJobs } from "@/lib/jobs";
import { listEntries } from "@/lib/timeclock";
import { nyToIso, payrollCsv } from "@/lib/hours";
import { addDays, isIsoDay, mondayOf, todayIso } from "@/lib/schedule";

/** The week's hours as a payroll file (CSV) for Gusto, QuickBooks Payroll or the accountant. */
export async function GET(request: Request) {
  const membership = await getMembership();
  if (!membership || (membership.role !== "owner" && membership.role !== "office")) return new Response("Not allowed", { status: 403 });
  const week = new URL(request.url).searchParams.get("semana") ?? "";
  const monday = mondayOf(isIsoDay(week) ? week : todayIso());
  const [entries, crew, jobs] = await Promise.all([
    listEntries(nyToIso(monday, "00:00"), nyToIso(addDays(monday, 7), "00:00")),
    listCrew(true),
    listJobs(addDays(monday, -60), addDays(monday, 6)),
  ]);
  const csv = payrollCsv(entries, crew, Object.fromEntries(jobs.map((j) => [j.id, j.title])));
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="horas-${monday}.csv"`,
      "cache-control": "no-store",
    },
  });
}

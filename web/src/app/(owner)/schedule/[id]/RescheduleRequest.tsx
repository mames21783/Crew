import Link from "next/link";
import type { Dict, Lang } from "@/lib/dictionary";
import type { Job } from "@/lib/jobs";
import { formatDay, formatDayTime } from "@/lib/dates";
import { startPassed } from "@/lib/schedule";
import { keepJobDay } from "../actions";

/** The customer asked for another day. Nothing moves until the owner picks it. */
export function RescheduleRequest({ job, t, lang }: { job: Job; t: Dict; lang: Lang }) {
  if (!job.resched_at || job.status !== "scheduled" || !job.customer) return null;
  const { name, phone } = job.customer;
  const day = job.resched_day && !startPassed({ day: job.resched_day, start_time: null }) ? job.resched_day : "";
  // Their words in the app's language when we have them, with the original underneath.
  const translated = job.resched_note_lang === lang && job.resched_note_tr ? job.resched_note_tr : "";
  const note = translated || job.resched_note;
  return (
    <section className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-amber-900" data-testid="reschedule-request">
      <h2 className="font-bold">📅 {t.reschedTitle.replace("{name}", name.trim().split(/\s+/)[0] || t.customer)}</h2>
      <p className="text-xs">{formatDayTime(job.resched_at, lang)}</p>
      {job.resched_day && <p className="mt-2 text-[15px]">{t.reschedWants} <b>{formatDay(job.resched_day, lang, "long")}</b></p>}
      {note && <p className="mt-2 text-[15px] whitespace-pre-line">“{note}”</p>}
      {translated && translated !== job.resched_note && <p className="mt-1 text-xs">{t.reschedOriginal} “{job.resched_note}”</p>}
      <Link href={`/schedule/${job.id}/edit${day ? `?dia=${day}` : ""}`} className="btn-primary mt-3">{t.reschedPick}</Link>
      <p className="mt-1 text-xs">{t.reschedHelp}</p>
      <div className={`mt-3 grid gap-2 ${phone ? "grid-cols-2" : ""}`}>
        {phone && <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="btn-secondary">📞 {t.call}</a>}
        <form action={keepJobDay}>
          <input type="hidden" name="id" value={job.id} />
          <button className="btn-secondary h-full w-full">{t.reschedKeep}</button>
        </form>
      </div>
      <p className="mt-1 text-xs">{t.reschedKeepHelp}</p>
    </section>
  );
}

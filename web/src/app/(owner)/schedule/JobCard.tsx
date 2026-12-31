import Link from "next/link";
import type { Dict, Lang } from "@/lib/dictionary";
import type { Job } from "@/lib/jobs";
import { jobAddress } from "@/lib/address";
import { dayOfJob, formatTime } from "@/lib/schedule";
import { ChevronRightIcon } from "@/components/Icons";

const STATUS_STYLE: Record<Job["status"], string> = {
  scheduled: "bg-page text-muted",
  started: "bg-amber-100 text-amber-800",
  done: "bg-brand-light text-brand-dark",
  canceled: "bg-gray-100 text-gray-500 line-through",
};

export function statusLabel(t: Dict, status: Job["status"]) {
  return { scheduled: t.jobScheduled, started: t.jobStarted, done: t.jobDone, canceled: t.jobCanceled }[status];
}

/** One job in a day's list: time, title, customer, address and crew. */
export function JobCard({ job, day, t, lang, href }: { job: Job; day: string; t: Dict; lang: Lang; href: string }) {
  const part = dayOfJob(job, day);
  return (
    <Link href={href} data-testid="job-card" className="card flex items-center gap-3 active:bg-gray-50">
      <div className="w-16 shrink-0 text-center">
        <p className="text-[15px] font-extrabold tabular-nums">{job.start_time ? formatTime(job.start_time, lang) : "—"}</p>
        {part && <p className="text-[11px] font-semibold text-muted">{t.jobDayOf.replace("{n}", String(part.n)).replace("{of}", String(part.of))}</p>}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{job.title}</p>
        <p className="truncate text-sm text-muted">{[job.customer?.name, jobAddress(job.address, job.customer?.address ?? "")].filter(Boolean).join(" · ")}</p>
        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
          <span className={`rounded-full px-2 py-0.5 font-bold ${STATUS_STYLE[job.status]}`}>{statusLabel(t, job.status)}</span>
          {job.resched_at && job.status === "scheduled" && <span data-testid="job-wants-another-day" className="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-800">📅 {t.reschedChip}</span>}
          {job.crew.length > 0
            ? <span className="truncate text-muted">👷 {job.crew.map((c) => c.name.split(" ")[0]).join(", ")}</span>
            : job.status === "scheduled" && <span className="truncate font-semibold text-amber-800">{t.jobNobody}</span>}
        </p>
      </div>
      <ChevronRightIcon className="h-5 w-5 shrink-0 text-gray-400" />
    </Link>
  );
}

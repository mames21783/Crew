import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBusiness } from "@/lib/data";
import { getJob, listCrew } from "@/lib/jobs";
import { getT } from "@/lib/i18n";
import { siteOrigin } from "@/lib/origin";
import { PageHeader } from "@/components/PageHeader";
import { formatDay, formatDayTime } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { formatTime, lastDay, mapsLink } from "@/lib/schedule";
import { shareLinks } from "@/lib/share";
import { fill } from "@/lib/dictionary";
import { setJobStatus } from "../actions";
import { statusLabel } from "../JobCard";
import { DeleteJobButton } from "./DeleteJobButton";
import { entriesForJob } from "@/lib/timeclock";
import { formatHours, jobLaborCents } from "@/lib/hours";
import { jobPhotos } from "@/lib/job-photos";
import { JobPhotos } from "@/components/JobPhotos";

export default async function JobPage({ params, searchParams }: PageProps<"/schedule/[id]">) {
  const { role } = await requireBusiness();
  const { id } = await params;
  const created = (await searchParams).nuevo === "1";
  const { t, lang } = await getT();
  const [job, roster, origin] = await Promise.all([getJob(id), listCrew(true), siteOrigin()]);
  if (!job) notFound();
  const [shifts, photos] = await Promise.all([entriesForJob(job.id).catch(() => []), jobPhotos(job.id)]);
  const labor = jobLaborCents(shifts, Object.fromEntries(roster.map((m) => [m.id, m.hourly_cents])));
  const canEdit = role === "owner" || role === "office";
  const address = job.address || job.customer?.address || "";
  const when = [
    formatDay(job.day, lang, "long") + (job.days > 1 ? ` → ${formatDay(lastDay(job), lang, "long")}` : ""),
    job.start_time ? formatTime(job.start_time, lang) : "",
  ].filter(Boolean).join(" · ");
  const crewNotice = (name: string) => fill(t.jobCrewNotice, name.split(" ")[0])
    .replace("{job}", job.title).replace("{when}", when).replace("{address}", address || "—")
    .replace("{link}", `${origin}/dia/${job.id}`);
  const statusButton = (status: string, label: string, primary = false) => (
    <form action={setJobStatus}>
      <input type="hidden" name="id" value={job.id} />
      <input type="hidden" name="status" value={status} />
      <button className={primary ? "btn-primary w-full" : "btn-secondary w-full"}>{label}</button>
    </form>
  );

  return (
    <main className="pb-6">
      <PageHeader title={job.title} backHref={`/schedule?dia=${job.day}`} backLabel={t.back}
        action={canEdit ? <Link href={`/schedule/${job.id}/edit`} className="text-sm font-semibold text-brand">{t.edit}</Link> : undefined} />
      <div className="space-y-4 px-4">
        {created && <p role="status" className="rounded-xl bg-brand-light px-4 py-3 text-sm font-medium text-brand-dark">✓ {t.jobSaved}</p>}
        <section className="card space-y-2">
          <p className="text-sm"><span className="font-semibold">{statusLabel(t, job.status)}</span>
            {job.started_at && <span className="text-muted"> · {t.jobStartedAt} {formatDayTime(job.started_at, lang)}</span>}
            {job.finished_at && <span className="text-muted"> · {t.jobFinishedAt} {formatDayTime(job.finished_at, lang)}</span>}
          </p>
          <p className="text-[15px] font-semibold first-letter:uppercase">📅 {when}</p>
          {address && (
            <a href={mapsLink(address)} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-[15px] font-semibold text-brand">
              📍 <span className="flex-1 underline-offset-2">{address}</span> <span className="text-sm">{t.jobDirections}</span>
            </a>
          )}
          {job.customer && (
            <p className="text-[15px]">👤 <Link href={`/customers/${job.customer.id}`} className="font-semibold text-brand">{job.customer.name}</Link>
              {job.customer.phone && <> · <a href={`tel:${job.customer.phone.replace(/[^\d+]/g, "")}`} className="font-semibold text-brand">{t.call}</a></>}
            </p>
          )}
          {job.quoted_cents > 0 && <p className="text-sm text-muted">💵 {t.jobQuoted}: {formatMoney(job.quoted_cents, lang)}</p>}
          {job.estimate_id && <Link href={`/estimates/${job.estimate_id}`} className="block text-sm font-semibold text-brand">📝 {t.jobSeeEstimate}</Link>}
        </section>

        {job.notes && (
          <section className="card">
            <h2 className="text-sm font-semibold text-muted">{t.jobNotes}</h2>
            <p className="mt-1 whitespace-pre-line">{job.notes}</p>
          </section>
        )}

        <section className="card">
          <h2 className="font-bold">👷 {t.jobWho}</h2>
          {job.crew.length === 0 ? (
            <p className="mt-1 text-sm text-muted">{t.jobNoCrew}</p>
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {job.crew.map((c) => {
                const member = roster.find((m) => m.id === c.id);
                const wa = member?.phone ? shareLinks({ phone: member.phone, email: "" }, crewNotice(c.name), job.title).whatsappHref : null;
                return (
                  <li key={c.id} className="flex items-center gap-2 py-2">
                    <span className="flex-1 font-medium">{c.name}</span>
                    {wa && <a href={wa} target="_blank" rel="noreferrer" data-testid="job-notify-crew" className="rounded-full bg-[#25d366] px-3 py-1.5 text-xs font-bold text-white">{t.jobNotifyCrew}</a>}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {photos && (canEdit || photos.length > 0) && (
          <JobPhotos jobId={job.id} photos={photos} manager={canEdit} words={{ title: t.jobPhotosTitle, help: t.jobPhotosHelp, before: t.jobPhotoBefore, after: t.jobPhotoAfter, add: t.jobPhotoAdd,
          saving: t.jobPhotoSaving, customerSees: t.jobPhotoCustomerSees, del: t.jobPhotoDelete, confirmDelete: t.jobPhotoConfirmDelete,
          none: t.jobPhotoNone, error: t.jobPhotoError, full: t.jobPhotoFull, notReady: t.jobPhotoNotReady }} />
        )}

        {shifts.length > 0 && (
          <section className="card" data-testid="job-labor">
            <h2 className="font-bold">⏱️ {t.jobLabor}</h2>
            <p className="mt-1 text-[15px]"><span className="font-bold">{formatHours(labor.hours, lang)}</span>
              {labor.cents > 0 && <> · <span className="font-bold text-brand">{formatMoney(labor.cents, lang)}</span> {t.jobLaborPay}</>}
            </p>
            <Link href="/hours" className="mt-1 block text-sm font-semibold text-brand">{t.hoursTitle} →</Link>
          </section>
        )}

        {canEdit && (
          <div className="grid grid-cols-2 gap-3">
            {job.status === "scheduled" && statusButton("started", `▶️ ${t.jobStart}`, true)}
            {(job.status === "scheduled" || job.status === "started") && statusButton("done", `✅ ${t.jobFinish}`, job.status === "started")}
            {job.status === "started" && statusButton("scheduled", t.jobUndoStart)}
            {(job.status === "done" || job.status === "canceled") && statusButton("scheduled", t.jobReopen)}
            {job.status === "scheduled" && statusButton("canceled", t.jobCancel)}
          </div>
        )}
        {canEdit && <DeleteJobButton id={job.id} t={t} />}
      </div>
    </main>
  );
}

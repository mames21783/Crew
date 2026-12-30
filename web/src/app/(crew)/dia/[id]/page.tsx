import Link from "next/link";
import { notFound } from "next/navigation";
import { crewJob } from "@/lib/jobs";
import { getT } from "@/lib/i18n";
import { jobAddress } from "@/lib/address";
import { formatDay, formatDayTime } from "@/lib/dates";
import { formatTime, lastDay, mapsLink } from "@/lib/schedule";
import { BackLink } from "@/components/Trail";
import { ChevronLeftIcon } from "@/components/Icons";
import { statusLabel } from "../../../(owner)/schedule/JobCard";
import { crewClock, crewSetStatus } from "../actions";
import { ClockButton } from "@/components/ClockButton";
import { myClock } from "@/lib/timeclock";
import { jobPhotos } from "@/lib/job-photos";
import { JobPhotos } from "@/components/JobPhotos";

/** One job for the crew: where, when, the customer's phone, notes, and Empecé / Terminé. */
export default async function CrewJobPage({ params, searchParams }: PageProps<"/dia/[id]">) {
  const { id } = await params;
  const receiptSaved = (await searchParams).recibo === "1";
  const { t, lang } = await getT();
  const job = await crewJob(id);
  if (!job) notFound();
  const [clock, photos] = await Promise.all([myClock(0).catch(() => null), jobPhotos(job.id)]);
  const labels = { clockIn: t.clockInHere, clockOut: t.clockOut, locating: t.clockLocating, failed: t.errorGeneric };
  const address = jobAddress(job.address, job.customer?.address ?? "");
  const button = (status: "started" | "done", label: string) => (
    <form action={crewSetStatus}>
      <input type="hidden" name="id" value={job.id} />
      <input type="hidden" name="status" value={status} />
      <button className="btn-primary w-full py-4 text-lg">{label}</button>
    </form>
  );
  return (
    <main className="space-y-4 px-4 pt-3">
      <BackLink href="/dia" className="-ml-1 inline-flex items-center gap-1 text-sm font-semibold text-brand">
        <ChevronLeftIcon className="h-5 w-5" /> {t.back}
      </BackLink>
      <h1 className="text-2xl font-bold tracking-tight">{job.title}</h1>
      <section className="card space-y-2">
        <p className="text-sm font-semibold">{statusLabel(t, job.status)}
          {job.started_at && <span className="font-normal text-muted"> · {t.jobStartedAt} {formatDayTime(job.started_at, lang)}</span>}
        </p>
        <p className="text-[15px] font-semibold first-letter:uppercase">📅 {formatDay(job.day, lang, "long")}{job.days > 1 ? ` → ${formatDay(lastDay(job), lang, "long")}` : ""}{job.start_time ? ` · ${formatTime(job.start_time, lang)}` : ""}</p>
        {address && (
          <a href={mapsLink(address)} target="_blank" rel="noreferrer" className="block rounded-xl bg-brand-light px-3 py-3 text-[15px] font-semibold text-brand-dark">
            📍 {address}<span className="mt-0.5 block text-sm">{t.jobDirections} →</span>
          </a>
        )}
        {job.customer && (
          <p className="text-[15px]">👤 {job.customer.name}
            {job.customer.phone && <> · <a href={`tel:${job.customer.phone.replace(/[^\d+]/g, "")}`} className="font-semibold text-brand">{t.call}</a></>}
          </p>
        )}
      </section>
      {job.estimate_id && job.status !== "done" && (
        <Link href={`/dia/${job.id}/compras`} data-testid="crew-shopping" className="btn-secondary">🛒 {t.shopTitle}</Link>
      )}
      {job.notes && (
        <section className="card">
          <h2 className="text-sm font-semibold text-muted">{t.jobNotes}</h2>
          <p className="mt-1 whitespace-pre-line">{job.notes}</p>
        </section>
      )}
      {clock && job.status !== "done" && (clock.open
        ? <ClockButton action={crewClock} mode="out" labels={labels} />
        : <ClockButton action={crewClock} mode="in" job={job.id} labels={labels} />)}
      {job.status === "scheduled" && button("started", `▶️ ${t.crewStart}`)}
      {job.status === "started" && button("done", `✅ ${t.crewFinish}`)}
      {photos && job.status !== "canceled" && (
        <JobPhotos jobId={job.id} photos={photos} manager={false} words={{ title: t.jobPhotosTitle, help: t.jobPhotosHelpCrew, before: t.jobPhotoBefore, after: t.jobPhotoAfter, add: t.jobPhotoAdd,
          saving: t.jobPhotoSaving, customerSees: t.jobPhotoCustomerSees, del: t.jobPhotoDelete, confirmDelete: t.jobPhotoConfirmDelete,
          none: t.jobPhotoNone, error: t.jobPhotoError, full: t.jobPhotoFull, notReady: t.jobPhotoNotReady }} />
      )}
      {receiptSaved && <p role="status" className="rounded-xl bg-brand-light px-4 py-3 text-sm font-medium text-brand-dark">✓ {t.expenseSaved}</p>}
      {job.status !== "done" && (
        <Link href={`/dia/${job.id}/recibo`} data-testid="crew-add-receipt" className="btn-secondary">📸 {t.receiptAddToJob}</Link>
      )}
      {job.status === "done" && <p className="rounded-xl bg-brand-light px-4 py-3 text-center font-semibold text-brand-dark">✅ {t.crewJobDone}</p>}
    </main>
  );
}

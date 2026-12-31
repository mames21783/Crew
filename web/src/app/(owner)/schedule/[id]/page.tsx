import Link from "next/link";
import { notFound } from "next/navigation";
import { readDb, requireBusiness } from "@/lib/data";
import { getJob, listCrew } from "@/lib/jobs";
import { getT } from "@/lib/i18n";
import { siteOrigin } from "@/lib/origin";
import { PageHeader } from "@/components/PageHeader";
import { jobAddress } from "@/lib/address";
import { formatDay, formatDayTime } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { addDays, formatTime, lastDay, mapsLink } from "@/lib/schedule";
import { shareLinks } from "@/lib/share";
import { emailConfigured } from "@/lib/email";
import { goodEmail } from "@/lib/reminder-channels";
import { jobNews } from "@/lib/job-email-rules";
import { isDemoViewer } from "@/lib/demo-server";
import { fill } from "@/lib/dictionary";
import { setJobStatus } from "../actions";
import { statusLabel } from "../JobCard";
import { RescheduleRequest } from "./RescheduleRequest";
import { TellCustomer } from "./TellCustomer";
import { DeleteJobButton } from "./DeleteJobButton";
import { entriesForJob, listEntries } from "@/lib/timeclock";
import { entryDay, formatHours, isDaily, jobLaborCents, nyToIso } from "@/lib/hours";
import { jobPhotos } from "@/lib/job-photos";
import { JobPhotos } from "@/components/JobPhotos";
import { listExpenses } from "@/lib/expenses";
import { jobProfit } from "@/lib/profit";
import { sendReviewRequest } from "../../messages/actions";
import type { Dict } from "@/lib/dictionary";

const reviewErrors: Record<string, keyof Dict> = {
  nophone: "chatErrNophone", translate: "chatErrTranslate", window: "chatErrTemplate", template: "chatErrTemplate",
  number: "chatErrNumber", config: "chatErrConfig", other: "chatErrOther", demoLimit: "chatErrDemoLimit", already: "reviewAlready",
};

export default async function JobPage({ params, searchParams }: PageProps<"/schedule/[id]">) {
  const { role, business } = await requireBusiness();
  const { id } = await params;
  const query = await searchParams;
  const created = query.nuevo === "1";
  const reviewProblem = String(query.review ?? "");
  const { t, lang } = await getT();
  const [job, roster, origin] = await Promise.all([getJob(id), listCrew(true), siteOrigin()]);
  if (!job) notFound();
  const canEdit = role === "owner" || role === "office";
  const askReview = canEdit && job.status === "done" && Boolean(job.customer?.phone);
  const [shifts, expenses, reviewAsked, photos, contact, demo] = await Promise.all([
    entriesForJob(job.id).catch(() => []),
    canEdit ? listExpenses({ jobId: job.id }).catch(() => []) : Promise.resolve([]),
    askReview
      ? readDb().then((db) => db.from("reminder_log").select("sent_at, ok").eq("kind", "review").eq("ref_id", job.customer!.id).maybeSingle()).then((r) => r.data)
      : Promise.resolve(null),
    jobPhotos(job.id),
    canEdit && job.customer
      ? readDb().then((db) => db.from("customers").select("email").eq("id", job.customer!.id).maybeSingle()).then((r) => r.data as { email: string } | null)
      : null,
    isDemoViewer(),
  ]);
  // Day-rate people split their day across that day's jobs: read their other shifts on those days.
  const dailyIds = new Set(roster.filter((m) => isDaily(m)).map((m) => m.id));
  const dailyShifts = shifts.filter((e) => dailyIds.has(e.crew_member_id));
  const sameDays = dailyShifts.length
    ? await listEntries(
      nyToIso(dailyShifts.map(entryDay).sort()[0], "00:00"),
      nyToIso(addDays(dailyShifts.map(entryDay).sort().at(-1)!, 1), "00:00"),
    ).catch(() => shifts)
    : shifts;
  const labor = jobLaborCents(shifts, Object.fromEntries(roster.map((m) => [m.id, m])), new Date(), sameDays);
  const spent = expenses.reduce((n, e) => n + e.amount_cents, 0);
  const profit = jobProfit(job.quoted_cents, spent, labor.cents);
  const healthStyle = { good: "bg-brand-light text-brand-dark", thin: "bg-amber-100 text-amber-800", loss: "bg-red-50 text-red-700", unknown: "bg-page text-muted" }[profit.health];
  const address = jobAddress(job.address, job.customer?.address ?? "");
  const when = [
    formatDay(job.day, lang, "long") + (job.days > 1 ? ` → ${formatDay(lastDay(job), lang, "long")}` : ""),
    job.start_time ? formatTime(job.start_time, lang) : "",
  ].filter(Boolean).join(" · ");
  const crewNotice = (name: string) => fill(t.jobCrewNotice, name.split(" ")[0])
    .replace("{job}", job.title).replace("{when}", when).replace("{address}", address ? `${address}\n🗺️ ${t.jobDirections}: ${mapsLink(address)}` : "—")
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
        {created && <p role="status" className="rounded-xl bg-brand-light px-4 py-3 text-sm font-medium text-brand-dark">✓ {job.crew.length ? t.jobSaved : t.jobSavedAlone}</p>}
        {canEdit && <RescheduleRequest job={job} t={t} lang={lang} />}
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
          {job.estimate_id && canEdit && <Link href={`/estimates/${job.estimate_id}/shopping`} data-testid="job-shopping" className="block text-sm font-semibold text-brand">🛒 {t.shopTitle}</Link>}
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

        {canEdit && <TellCustomer job={job} business={business.name} address={address} email={goodEmail(contact?.email)} link={job.public_token ? `${origin}/j/${job.public_token}` : ""} justSent={String(query.correo ?? "")} canEmail={emailConfigured && !demo} t={t} lang={lang} />}

        {photos && (canEdit || photos.length > 0) && (
          <JobPhotos jobId={job.id} photos={photos} manager={canEdit} words={{ title: t.jobPhotosTitle, help: t.jobPhotosHelp, before: t.jobPhotoBefore, after: t.jobPhotoAfter, add: t.jobPhotoAdd,
          saving: t.jobPhotoSaving, customerSees: t.jobPhotoCustomerSees, del: t.jobPhotoDelete, confirmDelete: t.jobPhotoConfirmDelete,
          none: t.jobPhotoNone, error: t.jobPhotoError, full: t.jobPhotoFull, notReady: t.jobPhotoNotReady }} />
        )}

        {canEdit && (
          <section className="card" data-testid="job-profit">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">💰 {t.profitTitle}</h2>
              {profit.margin !== null && <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${healthStyle}`}>{Math.round(profit.margin * 100)}%</span>}
            </div>
            <dl className="mt-2 space-y-1 text-[15px]">
              <div className="flex justify-between"><dt>{t.jobQuoted}</dt><dd className="font-semibold tabular-nums">{formatMoney(profit.priceCents, lang)}</dd></div>
              <div className="flex justify-between"><dt>🧾 {t.profitExpenses}</dt><dd className="tabular-nums">− {formatMoney(profit.expensesCents, lang)}</dd></div>
              <div className="flex justify-between"><dt>⏱️ {t.profitLabor} {labor.hours > 0 && <span className="text-sm text-muted">({formatHours(labor.hours, lang)})</span>}</dt><dd className="tabular-nums">− {formatMoney(profit.laborCents, lang)}</dd></div>
              <div className="flex justify-between border-t border-line pt-1 text-base font-extrabold">
                <dt>{t.profitLeft}</dt><dd className={`tabular-nums ${profit.profitCents < 0 ? "text-red-600" : "text-brand"}`}>{formatMoney(profit.profitCents, lang)}</dd>
              </div>
            </dl>
            {profit.health === "loss" && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{t.profitLossNote}</p>}
            {profit.health === "unknown" && <p className="mt-2 text-sm text-muted">{t.profitNoPrice}</p>}
            {labor.hours > 0 && labor.cents === 0 && <p className="mt-2 text-xs text-muted">{t.profitNoRates}</p>}
            {expenses.length > 0 && (
              <ul className="mt-3 space-y-1 border-t border-line pt-2 text-sm">
                {expenses.map((e) => (
                  <li key={e.id} className="flex justify-between gap-2">
                    <span className="truncate">{e.vendor || t.expenseCategories[e.category]} · <span className="text-muted">{formatDay(e.spent_on, lang)}</span>{e.receipt_path ? " 🧾" : ""}</span>
                    <span className="tabular-nums">{formatMoney(e.amount_cents, lang)}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link href={`/expenses/new?job=${job.id}`} data-testid="job-add-receipt" className="btn-secondary mt-3">📸 {t.receiptAddToJob}</Link>
          </section>
        )}

        {askReview && (
          <section className="card" data-testid="job-review">
            <h2 className="font-bold">⭐ {t.reviewAskTitle}</h2>
            {reviewAsked ? (
              <p className="mt-1 text-sm text-muted" data-testid="job-review-asked">✓ {fill(t.reviewAskedOn, formatDayTime(reviewAsked.sent_at as string, lang))}</p>
            ) : (
              <form action={sendReviewRequest} className="mt-2">
                <p className="mb-2 text-sm text-muted">{t.reviewAskSub}</p>
                <input type="hidden" name="$job" value={job.id} />
                <button className="btn-primary w-full" data-testid="job-review-ask">⭐ {t.reviewAskButton}</button>
              </form>
            )}
            {reviewProblem && reviewErrors[reviewProblem] && (
              <p role="alert" className="mt-2 text-sm font-medium text-red-600">{String(t[reviewErrors[reviewProblem]])}</p>
            )}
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
        {canEdit && <DeleteJobButton id={job.id} tells={job.status === "scheduled" && emailConfigured && jobNews({ ...job, status: "canceled" }, job.told_for ?? "") === "canceled"} t={t} />}
      </div>
    </main>
  );
}

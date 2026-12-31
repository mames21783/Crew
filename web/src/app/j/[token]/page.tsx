import type { Metadata } from "next";
import { BusinessBrand, ViaBrand } from "@/components/BusinessBrand";
import { ListenButton } from "@/components/ListenButton";
import { formatDay } from "@/lib/dates";
import { customerText } from "@/lib/estimate-text";
import { linkPreview } from "@/lib/link-preview";
import { listenVoice } from "@/lib/listen";
import { formatPhone } from "@/lib/phone";
import { jobSpeech } from "@/lib/reschedule";
import { formatTime, startPassed, todayIso } from "@/lib/schedule";
import { getPublicJob } from "./data";
import { RescheduleForm } from "./RescheduleForm";

export async function generateMetadata({ params }: PageProps<"/j/[token]">): Promise<Metadata> {
  const job = await getPublicJob((await params).token);
  if (!job) return { title: "Job", robots: { index: false, follow: false } };
  const words = customerText[job.customer.language];
  return linkPreview({ title: `${words.yourJob} · ${job.business.name}`, description: words.previewJob, business: job.business.name, logo: job.business.logo });
}

/** The customer's page for one job: the day it's on, and "Need to Reschedule". */
export default async function PublicJobPage({ params }: PageProps<"/j/[token]">) {
  const { token } = await params;
  const job = await getPublicJob(token);
  if (!job) {
    return (
      <main className="mx-auto max-w-xl px-5 py-16 text-center">
        <p className="text-gray-700">{customerText.en.jobNotFound}</p>
        <p className="mt-2 text-gray-500">{customerText.es.jobNotFound}</p>
      </main>
    );
  }
  const { business, customer } = job;
  const lang = customer.language;
  const w = customerText[lang];
  const day = formatDay(job.day, lang, "long");
  const time = formatTime(job.start_time, lang);
  const passed = job.status === "scheduled" && startPassed(job);
  const closed = job.status === "canceled" ? w.jobCanceledNote : job.status === "done" ? w.jobDoneNote : job.status === "started" ? w.jobStartedNote : passed ? w.jobPassedNote : "";
  const canAsk = !closed && !job.asked;
  const note = closed || (job.asked ? w.rescheduleDone(business.name) : "");
  const speech = jobSpeech({
    name: customer.name, business: business.name, phone: business.phone, lang, note, canAsk,
    when: closed ? "" : `${day}${time ? ` ${w.jobAt} ${time}` : ""}`, address: job.address,
  });
  return (
    <main lang={lang} className="mx-auto max-w-xl px-4 pt-[max(env(safe-area-inset-top),1.5rem)] pb-12">
      <ListenButton sentences={speech} voice={listenVoice({ kind: "j", token }, lang, speech)} lang={lang} label={w.listenJob} stopLabel={w.stopListening} />
      <article className="card">
        <BusinessBrand name={business.name} phone={business.phone} logoUrl={business.logo} />
        <p className="mt-4 text-sm text-muted">{closed ? w.yourJob : w.jobIsOn}</p>
        <p className={`text-xl font-bold ${job.status === "canceled" ? "text-gray-500 line-through" : ""}`} data-testid="job-when">{day}{time ? ` ${w.jobAt} ${time}` : ""}</p>
        {job.address && <p className="mt-1 text-[15px]">📍 {job.address}</p>}
      </article>
      {note && (
        <section role="status" className="mt-3 rounded-2xl bg-brand-light px-4 py-3 text-brand-dark" data-testid="job-note">
          <p className="font-semibold">{note}</p>
          {!closed && job.asked && (
            <p className="mt-2 text-sm">{w.rescheduleAsked}: {[job.asked.day ? formatDay(job.asked.day, lang, "long") : "", job.asked.note].filter(Boolean).join(" · ")}</p>
          )}
        </section>
      )}
      {canAsk && (
        <RescheduleForm token={token} today={todayIso()} lang={lang} words={{
          title: w.reschedule, how: w.rescheduleHow(business.name), day: w.rescheduleDay, note: w.rescheduleNote, notePh: w.rescheduleNotePh,
          talk: w.rescheduleTalk, talking: w.rescheduleTalking, send: w.rescheduleSend, sending: w.rescheduleSending,
          rescheduleNeeded: w.rescheduleNeeded, rescheduleDayPast: w.rescheduleDayPast, tryAgain: w.tryAgain, micBlocked: w.micBlocked,
        }} />
      )}
      {business.phone && (
        <p className="mt-4 text-center text-sm text-gray-600">
          {w.questions}{" "}
          <a href={`tel:${business.phone.replace(/[^\d+]/g, "")}`} className="font-semibold text-brand">{formatPhone(business.phone)}</a>
        </p>
      )}
      <ViaBrand />
    </main>
  );
}

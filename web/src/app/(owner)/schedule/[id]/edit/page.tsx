import { notFound } from "next/navigation";
import { listCustomers, requireBusiness } from "@/lib/data";
import { getJob, listCrew } from "@/lib/jobs";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import { jobAddress } from "@/lib/address";
import { JobForm } from "../../JobForm";
import { updateJob } from "../../actions";
import { isIsoDay } from "@/lib/schedule";
import { voiceConfigured } from "@/lib/voice";

export default async function EditJobPage({ params, searchParams }: PageProps<"/schedule/[id]/edit">) {
  await requireBusiness();
  const { id } = await params;
  // The day the customer asked for, from their request on the job's page.
  const asked = String((await searchParams).dia ?? "");
  const { t, lang } = await getT();
  const [job, customers, crew] = await Promise.all([getJob(id), listCustomers(), listCrew()]);
  if (!job) notFound();
  return (
    <main className="pb-6">
      <PageHeader title={t.jobEdit} backHref={`/schedule/${id}`} backLabel={t.back} />
      <JobForm t={t} lang={lang} serverVoice={voiceConfigured} action={updateJob} cancelHref={`/schedule/${id}`}
        customers={customers.map((c) => ({ id: c.id, name: c.name, address: c.address }))}
        crew={crew.map((c) => ({ id: c.id, name: c.name, role: c.role }))}
        job={{
          id: job.id, title: job.title, customer_id: job.customer_id ?? "", estimate_id: job.estimate_id ?? "",
          address: jobAddress(job.address, job.customer?.address ?? ""), day: isIsoDay(asked) ? asked : job.day, start_time: (job.start_time ?? "").slice(0, 5), days: job.days,
          notes: job.notes, quoted: job.quoted_cents ? (job.quoted_cents / 100).toFixed(2) : "",
          crew: job.crew.map((c) => c.id),
        }} />
    </main>
  );
}

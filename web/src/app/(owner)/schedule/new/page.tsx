import { redirect } from "next/navigation";
import { getEstimate, getCustomer, invoicesForEstimate, listCustomers, requireBusiness } from "@/lib/data";
import { paidToSchedule } from "@/lib/estimate-steps";
import { listCrew } from "@/lib/jobs";
import { getT } from "@/lib/i18n";
import { Guide } from "@/components/Guide";
import { PageHeader } from "@/components/PageHeader";
import { isIsoDay, todayIso } from "@/lib/schedule";
import { JobForm } from "../JobForm";
import { createJob } from "../actions";
import { voiceConfigured } from "@/lib/voice";

/** New job. From an accepted estimate (?estimate=), a customer (?customer=) or a day on the agenda (?dia=). */
export default async function NewJobPage({ searchParams }: PageProps<"/schedule/new">) {
  await requireBusiness();
  const { t, lang } = await getT();
  const params = await searchParams;
  const str = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : "");
  const [estimate, customerParam, customers, crew] = await Promise.all([
    str("estimate") ? getEstimate(str("estimate")) : null,
    str("customer") ? getCustomer(str("customer")) : null,
    listCustomers(),
    listCrew(),
  ]);
  // Payment first: the estimate shows what is missing before this job can be scheduled.
  if (estimate && !paidToSchedule(estimate.total_cents, (await invoicesForEstimate(estimate.id)).list)) redirect(`/estimates/${estimate.id}`);
  const customerId = estimate?.customer_id ?? customerParam?.id ?? "";
  const customer = customers.find((c) => c.id === customerId);
  const guide = str("guia") === "1";
  const back = estimate ? `/estimates/${estimate.id}` : customerParam ? `/customers/${customerParam.id}` : isIsoDay(str("dia")) ? `/schedule?dia=${str("dia")}` : "/schedule";
  return (
    <main className="pb-6">
      {guide && <Guide kind="job" t={t} lang={lang} serverVoice={voiceConfigured} />}
      <PageHeader title={t.jobNew} backHref={back} backLabel={t.back} />
      <JobForm guided={guide} t={t} lang={lang} serverVoice={voiceConfigured} action={createJob} cancelHref={back}
        customers={customers.map((c) => ({ id: c.id, name: c.name, address: c.address }))}
        crew={crew.map((c) => ({ id: c.id, name: c.name, role: c.role }))}
        job={{
          title: estimate?.title || "",
          customer_id: customerId,
          estimate_id: estimate?.id ?? "",
          address: customer?.address ?? "",
          day: isIsoDay(str("dia")) ? str("dia") : estimate ? "" : todayIso(), // from an estimate the owner picks the day: today would be a guess
          start_time: "08:00",
          days: 1,
          notes: "",
          quoted: estimate ? (estimate.total_cents / 100).toFixed(2) : "",
          crew: [],
        }} />
    </main>
  );
}

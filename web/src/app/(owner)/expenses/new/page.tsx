import { requireBusiness } from "@/lib/data";
import { getJob, listJobs } from "@/lib/jobs";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import { ExpenseForm } from "@/components/ExpenseForm";
import { addDays, todayIso } from "@/lib/schedule";
import { saveExpense, scanReceipt } from "../actions";
import { voiceConfigured } from "@/lib/voice";

export default async function NewExpensePage({ searchParams }: PageProps<"/expenses/new">) {
  await requireBusiness();
  const { t, lang } = await getT();
  const jobParam = (await searchParams).job;
  const today = todayIso();
  const job = typeof jobParam === "string" ? await getJob(jobParam) : null;
  const jobs = job ? [] : await listJobs(addDays(today, -60), addDays(today, 30));
  const back = job ? `/schedule/${job.id}` : "/expenses";
  return (
    <main className="pb-6">
      <PageHeader title={job ? `${t.expenseNew} · ${job.title}` : t.expenseNew} backHref={back} backLabel={t.back} />
      <ExpenseForm t={t} lang={lang} serverVoice={voiceConfigured} scan={scanReceipt} save={saveExpense} today={today} cancelHref={back}
        jobId={job?.id} jobs={job ? undefined : jobs.filter((j) => j.status !== "canceled").map((j) => ({ id: j.id, title: j.title }))} />
    </main>
  );
}

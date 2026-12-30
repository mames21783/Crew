import { notFound } from "next/navigation";
import { crewJob } from "@/lib/jobs";
import { getT } from "@/lib/i18n";
import { todayIso } from "@/lib/schedule";
import { ExpenseForm } from "@/components/ExpenseForm";
import { BackLink } from "@/components/Trail";
import { ChevronLeftIcon } from "@/components/Icons";
import { crewSaveExpense, crewScanReceipt } from "../../actions";

/** A crew member files a store receipt on their job. */
export default async function CrewReceiptPage({ params }: PageProps<"/dia/[id]/recibo">) {
  const { id } = await params;
  const { t, lang } = await getT();
  const job = await crewJob(id);
  if (!job) notFound();
  return (
    <main className="space-y-3 pt-3 pb-6">
      <BackLink href={`/dia/${job.id}`} className="ml-3 inline-flex items-center gap-1 text-sm font-semibold text-brand">
        <ChevronLeftIcon className="h-5 w-5" /> {t.back}
      </BackLink>
      <h1 className="px-4 text-2xl font-bold tracking-tight">{t.receiptSnap} · {job.title}</h1>
      <ExpenseForm t={t} lang={lang} scan={crewScanReceipt} save={crewSaveExpense} jobId={job.id} today={todayIso()} cancelHref={`/dia/${job.id}`} />
    </main>
  );
}

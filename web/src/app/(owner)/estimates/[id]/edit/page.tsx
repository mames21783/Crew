import { notFound, redirect } from "next/navigation";
import { getEstimate, invoicesForEstimate, listCustomers, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { voiceConfigured } from "@/lib/voice";
import { taxForAddress } from "@/lib/tax";
import { PageHeader } from "@/components/PageHeader";
import { KeptEstimate } from "../../KeptEstimate";
import { saveEstimate } from "../../actions";

export default async function EditEstimatePage({ params }: PageProps<"/estimates/[id]/edit">) {
  const { id } = await params;
  const { t, lang } = await getT();
  const [{ business }, estimate, customers] = await Promise.all([requireBusiness(), getEstimate(id), listCustomers()]);
  if (!estimate) notFound();
  const answered = estimate.status === "accepted" || estimate.status === "declined";
  // Once there's an invoice the estimate stays as it is.
  const invoices = answered ? await invoicesForEstimate(id) : { list: [], locked: false };
  if (invoices.locked) redirect(`/estimates/${id}`);
  const invoiceNumbers = invoices.list.map((i) => `#${i.number}`).join(", ");
  const note = answered
    ? t.editAnsweredNote.replace("{answer}", estimate.status === "accepted" ? t.answerAccepted : t.answerDeclined) +
      (invoiceNumbers ? ` ${t.invoiceWillBeRemoved.replace("{n}", invoiceNumbers)}` : "")
    : estimate.status === "sent" ? t.editSentNote : undefined;

  // Keep the estimate's customer in the list even if they were archived.
  const options = customers.map((c) => ({ id: c.id, name: c.name, language: c.language, tax: taxForAddress(c.address) }));
  if (estimate.customers && !options.some((c) => c.id === estimate.customer_id)) {
    options.unshift({ id: estimate.customer_id, name: estimate.customers.name, language: estimate.customers.language, tax: null });
  }

  return (
    <main>
      <PageHeader title={`${t.estimateNo}${estimate.number}`} backHref={`/estimates/${id}`} backLabel={t.back} />
      <KeptEstimate businessId={business.id} t={t} lang={lang} action={saveEstimate} customers={options} trades={business.trades ?? []}
          prices={business.price_book} settings={business.calc_settings} customItems={business.custom_items}
        estimate={estimate} cancelHref={`/estimates/${id}`} note={note} serverVoice={voiceConfigured} />
    </main>
  );
}

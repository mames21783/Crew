import { notFound, redirect } from "next/navigation";
import { getEstimate, listCustomers, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { taxForAddress } from "@/lib/tax";
import { PageHeader } from "@/components/PageHeader";
import { EstimateForm } from "../../EstimateForm";
import { saveEstimate } from "../../actions";

export default async function EditEstimatePage({ params }: PageProps<"/estimates/[id]/edit">) {
  const { id } = await params;
  const { t, lang } = await getT();
  const [{ business }, estimate, customers] = await Promise.all([requireBusiness(), getEstimate(id), listCustomers()]);
  if (!estimate) notFound();
  if (estimate.status === "accepted" || estimate.status === "declined") redirect(`/estimates/${id}`);

  // Keep the estimate's customer in the list even if they were archived.
  const options = customers.map((c) => ({ id: c.id, name: c.name, language: c.language, tax: taxForAddress(c.address) }));
  if (estimate.customers && !options.some((c) => c.id === estimate.customer_id)) {
    options.unshift({ id: estimate.customer_id, name: estimate.customers.name, language: estimate.customers.language, tax: null });
  }

  return (
    <main>
      <PageHeader title={`${t.estimateNo}${estimate.number}`} backHref={`/estimates/${id}`} backLabel={t.back} />
      <EstimateForm t={t} lang={lang} action={saveEstimate} customers={options} trades={business.trades ?? []}
          prices={business.price_book} settings={business.calc_settings}
        estimate={estimate} cancelHref={`/estimates/${id}`} />
    </main>
  );
}

import { notFound } from "next/navigation";
import { getCustomer } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { voiceConfigured } from "@/lib/voice";
import { PageHeader } from "@/components/PageHeader";
import { CustomerForm } from "../../CustomerForm";
import { updateCustomer } from "../../actions";

export default async function EditCustomerPage({ params, searchParams }: PageProps<"/customers/[id]/edit">) {
  const { id } = await params;
  // From an estimate that didn't arrive: back to it once the number is right.
  const query = await searchParams;
  const estimate = String(query.estimate ?? "");
  const { t, lang } = await getT();
  const customer = await getCustomer(id);
  if (!customer || customer.archived) notFound();
  return (
    <main>
      <PageHeader title={t.edit} backHref={`/customers/${id}`} backLabel={t.back} />
      <CustomerForm t={t} appLang={lang} serverVoice={voiceConfigured} action={updateCustomer} customer={customer} backTo={estimate} guided={query.guia === "1"}
        cancelHref={estimate ? `/estimates/${encodeURIComponent(estimate)}` : `/customers/${id}`} />
    </main>
  );
}

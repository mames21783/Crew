import { notFound } from "next/navigation";
import { getCustomer } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { voiceConfigured } from "@/lib/voice";
import { PageHeader } from "@/components/PageHeader";
import { CustomerForm } from "../../CustomerForm";
import { updateCustomer } from "../../actions";

export default async function EditCustomerPage({ params }: PageProps<"/customers/[id]/edit">) {
  const { id } = await params;
  const { t, lang } = await getT();
  const customer = await getCustomer(id);
  if (!customer || customer.archived) notFound();
  return (
    <main>
      <PageHeader title={t.edit} backHref={`/customers/${id}`} backLabel={t.back} />
      <CustomerForm t={t} appLang={lang} serverVoice={voiceConfigured} action={updateCustomer} customer={customer} cancelHref={`/customers/${id}`} />
    </main>
  );
}

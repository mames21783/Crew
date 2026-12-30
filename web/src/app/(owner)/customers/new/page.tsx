import { getT } from "@/lib/i18n";
import { voiceConfigured } from "@/lib/voice";
import { Guide } from "@/components/Guide";
import { PageHeader } from "@/components/PageHeader";
import { CustomerForm } from "../CustomerForm";
import { createCustomer } from "../actions";

export default async function NewCustomerPage({ searchParams }: PageProps<"/customers/new">) {
  const { guia } = await searchParams;
  const { t, lang } = await getT();
  // Leaving the first steps goes back to their list.
  const back = guia === "1" ? "/home" : "/customers";
  return (
    <main>
      {guia === "1" && <Guide kind="customer" t={t} lang={lang} serverVoice={voiceConfigured} />}
      <PageHeader title={t.newCustomer} backHref={back} backLabel={t.back} />
      <CustomerForm guided={guia === "1"} t={t} appLang={lang} serverVoice={voiceConfigured} action={createCustomer} cancelHref={back} />
    </main>
  );
}

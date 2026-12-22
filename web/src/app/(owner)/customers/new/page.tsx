import { getT } from "@/lib/i18n";
import { voiceConfigured } from "@/lib/voice";
import { PageHeader } from "@/components/PageHeader";
import { CustomerForm } from "../CustomerForm";
import { createCustomer } from "../actions";

export default async function NewCustomerPage() {
  const { t, lang } = await getT();
  return (
    <main>
      <PageHeader title={t.newCustomer} backHref="/customers" backLabel={t.back} />
      <CustomerForm t={t} appLang={lang} serverVoice={voiceConfigured} action={createCustomer} cancelHref="/customers" />
    </main>
  );
}

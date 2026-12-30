import Link from "next/link";
import { listCustomers, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { taxForAddress } from "@/lib/tax";
import { Guide } from "@/components/Guide";
import { PageHeader } from "@/components/PageHeader";
import { KeptEstimate } from "../KeptEstimate";
import { saveEstimate } from "../actions";
import { voiceConfigured } from "@/lib/voice";

export default async function NewEstimatePage({ searchParams }: PageProps<"/estimates/new">) {
  const { customer, draft, translator, guia } = await searchParams;
  const { t, lang } = await getT();
  const [{ business }, customers] = await Promise.all([requireBusiness(), listCustomers()]);
  const guide = guia === "1" && customers.length > 0;
  // Practicing the first steps with one customer: that's them, so there's nothing to choose.
  const customerId = typeof customer === "string" ? customer : guide && customers.length === 1 ? customers[0].id : undefined;
  // Leaving the first steps goes back to their list.
  const backHref = guide ? "/home" : typeof customer === "string" ? `/customers/${customerId}` : "/estimates";

  return (
    <main>
      {guide && <Guide kind="estimate" t={t} lang={lang} serverVoice={voiceConfigured} />}
      <PageHeader title={t.newEstimate} backHref={backHref} backLabel={t.back} />
      {customers.length === 0 ? (
        <div className="card mx-4 text-center">
          <p className="text-gray-600">{t.needCustomerFirst}</p>
          <Link href="/customers/new" className="btn-primary mt-4">{t.newCustomer}</Link>
        </div>
      ) : (
        <KeptEstimate
          guided={guide}
          businessId={business.id}
          draftId={typeof draft === "string" ? draft : undefined}
          fromTranslator={translator === "1"}
          t={t}
          lang={lang}
          action={saveEstimate}
          customers={customers.map((c) => ({ id: c.id, name: c.name, language: c.language, tax: taxForAddress(c.address) }))}
          trades={business.trades ?? []}
          prices={business.price_book} settings={business.calc_settings} customItems={business.custom_items}
          customerId={customers.some((c) => c.id === customerId) ? customerId : undefined}
          cancelHref={backHref}
          serverVoice={voiceConfigured}
        />
      )}
    </main>
  );
}

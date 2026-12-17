import Link from "next/link";
import { listCustomers, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { taxForAddress } from "@/lib/tax";
import { PageHeader } from "@/components/PageHeader";
import { EstimateForm } from "../EstimateForm";
import { saveEstimate } from "../actions";
import { voiceConfigured } from "@/lib/voice";

export default async function NewEstimatePage({ searchParams }: PageProps<"/estimates/new">) {
  const { customer } = await searchParams;
  const customerId = typeof customer === "string" ? customer : undefined;
  const { t, lang } = await getT();
  const [{ business }, customers] = await Promise.all([requireBusiness(), listCustomers()]);
  const backHref = customerId ? `/customers/${customerId}` : "/estimates";

  return (
    <main>
      <PageHeader title={t.newEstimate} backHref={backHref} backLabel={t.back} />
      {customers.length === 0 ? (
        <div className="card mx-4 text-center">
          <p className="text-gray-600">{t.needCustomerFirst}</p>
          <Link href="/customers/new" className="btn-primary mt-4">{t.newCustomer}</Link>
        </div>
      ) : (
        <EstimateForm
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

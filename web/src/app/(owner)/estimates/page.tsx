import Link from "next/link";
import { countCustomers, listEstimates, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import { PlusIcon } from "@/components/Icons";
import { EstimateList } from "./EstimateList";
import { EstimateTable } from "./EstimateTable";
import { UnfinishedEstimates } from "./UnfinishedEstimates";

export default async function EstimatesPage() {
  const { t, lang } = await getT();
  const [{ business }, estimates, customerCount] = await Promise.all([requireBusiness(), listEstimates(), countCustomers()]);

  return (
    <main>
      <PageHeader
        title={t.estimates}
        action={
          <Link href="/estimates/new" aria-label={t.newEstimate}
            className="rounded-full bg-brand p-2.5 text-white shadow-sm active:bg-brand-dark">
            <PlusIcon className="h-5 w-5" />
          </Link>
        }
      />
      <div className="px-4">
        <UnfinishedEstimates t={t} lang={lang} businessId={business.id} className="mb-3 lg:max-w-md" />
        {estimates.length === 0 ? (
          <div className="card text-center">
            <p className="font-semibold">{t.noEstimates}</p>
            <p className="mt-1 text-sm text-gray-600">
              {customerCount === 0 ? t.needCustomerFirst : t.noEstimatesSub}
            </p>
            <Link href={customerCount === 0 ? "/customers/new" : "/estimates/new"} className="btn-primary mt-4">
              {customerCount === 0 ? t.newCustomer : t.newEstimate}
            </Link>
          </div>
        ) : (
          <>
            <div className="lg:hidden"><EstimateList estimates={estimates} t={t} lang={lang} /></div>
            <div className="hidden lg:block"><EstimateTable estimates={estimates} t={t} lang={lang} /></div>
          </>
        )}
      </div>
    </main>
  );
}

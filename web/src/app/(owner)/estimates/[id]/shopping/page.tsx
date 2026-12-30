import { jobAddress } from "@/lib/address";
import { notFound } from "next/navigation";
import { getCustomer, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import { ShoppingList } from "@/components/ShoppingList";
import { estimateShopping } from "@/lib/shopping-server";
import { formatMoney } from "@/lib/money";
import { jobsFor } from "@/lib/jobs";
import { shoppingLabels } from "@/lib/shopping-labels";

/** The estimate's materials as a store list: check off in the aisle, or send it to the store. */
export default async function ShoppingPage({ params }: PageProps<"/estimates/[id]/shopping">) {
  const { business } = await requireBusiness();
  const { id } = await params;
  const { t, lang } = await getT();
  const found = await estimateShopping(id);
  if (!found) notFound();
  const { estimate, lines } = found;
  const [customer, jobs] = await Promise.all([
    estimate.customer_id ? getCustomer(estimate.customer_id) : Promise.resolve(null),
    jobsFor({ estimateId: estimate.id }).catch(() => []),
  ]);
  const address = jobAddress(jobs.find((j) => j.address)?.address ?? "", customer?.address ?? "");
  const total = lines.reduce((n, l) => n + l.cents, 0);
  return (
    <main className="pb-6">
      <PageHeader title={`🛒 ${t.shopTitle}`} backHref={`/estimates/${estimate.id}`} backLabel={t.back} />
      <div className="space-y-4 px-4">
        <p className="text-sm text-muted">#{estimate.number} · {estimate.title}</p>
        <ShoppingList lines={lines} business={business.name} job={estimate.title} address={address} appLang={lang}
          storageKey={`cx-shop-${estimate.id}`} money={lines.map((l) => formatMoney(l.cents, lang))} total={formatMoney(total, lang)}
          labels={shoppingLabels(t)} />
        <p className="text-xs text-muted">{t.shopNote}</p>
      </div>
    </main>
  );
}

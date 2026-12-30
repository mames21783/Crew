import { jobAddress } from "@/lib/address";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getT } from "@/lib/i18n";
import { ChevronLeftIcon } from "@/components/Icons";
import { ShoppingList } from "@/components/ShoppingList";
import { crewShopping } from "@/lib/shopping-server";
import { getCrewSelf } from "@/lib/jobs";
import { shoppingLabels } from "@/lib/shopping-labels";

/** The crew's store list for a job (no prices). */
export default async function CrewShoppingPage({ params }: PageProps<"/dia/[id]/compras">) {
  const { id } = await params;
  const { t, lang } = await getT();
  const [found, self] = await Promise.all([crewShopping(id), getCrewSelf()]);
  if (!found || !self) notFound();
  const { job, lines } = found;
  return (
    <main className="space-y-4 px-4 pt-3 pb-6">
      <Link href={`/dia/${job.id}`} className="-ml-1 inline-flex items-center gap-1 text-sm font-semibold text-brand">
        <ChevronLeftIcon className="h-5 w-5" /> {t.back}
      </Link>
      <h1 className="text-2xl font-bold tracking-tight">🛒 {t.shopTitle}</h1>
      <p className="text-sm text-muted">{job.title}</p>
      <ShoppingList lines={lines} business={self.business.name} job={job.title} address={jobAddress(job.address, job.customer?.address ?? "")}
        appLang={lang} storageKey={`cx-shop-job-${job.id}`} labels={shoppingLabels(t)} />
    </main>
  );
}

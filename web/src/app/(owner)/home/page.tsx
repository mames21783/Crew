import Link from "next/link";
import { brand } from "@/config/brand";
import { countCustomers, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { Greeting } from "@/components/Greeting";
import { ChevronRightIcon, DocIcon, PlusIcon, UsersIcon } from "@/components/Icons";

export default async function HomePage() {
  const { business } = await requireBusiness();
  const { t } = await getT();
  const customers = await countCustomers();
  const firstName = business.owner_name.split(" ")[0] ?? "";

  return (
    <main className="px-4 pt-[max(env(safe-area-inset-top),1rem)]">
      <div className="rounded-3xl bg-brand px-5 pt-5 pb-6 text-white shadow-sm">
        <p className="text-sm font-semibold opacity-80">{brand.name}</p>
        <h1 className="mt-1 text-2xl font-bold">
          <Greeting t={t} name={firstName} />
        </h1>
        <p className="mt-1 opacity-90">{business.name}</p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <Link href="/customers" className="card active:bg-gray-50">
          <UsersIcon className="h-6 w-6 text-brand" />
          <p className="mt-2 text-3xl font-bold">{customers}</p>
          <p className="text-sm text-gray-600">{t.customersCount}</p>
        </Link>
        <Link href="/customers/new" className="card flex flex-col justify-between active:bg-gray-50">
          <PlusIcon className="h-6 w-6 text-brand" />
          <p className="mt-2 font-semibold leading-tight">{t.newCustomer}</p>
        </Link>
      </div>

      {customers > 0 && (
        <Link href="/estimates/new" className="card mt-3 flex items-center gap-3 active:bg-gray-50">
          <DocIcon className="h-6 w-6 text-brand" />
          <p className="flex-1 font-semibold">{t.newEstimate}</p>
          <ChevronRightIcon className="h-5 w-5 text-gray-400" />
        </Link>
      )}

      {customers === 0 && (
        <Link href="/customers/new" className="card mt-4 flex items-center gap-3 active:bg-gray-50">
          <div className="flex-1">
            <p className="font-semibold">{t.addFirstCustomer}</p>
            <p className="text-sm text-gray-600">{t.addFirstCustomerSub}</p>
          </div>
          <ChevronRightIcon className="h-5 w-5 text-gray-400" />
        </Link>
      )}

      <div className="card mt-4 bg-brand-light ring-0">
        <p className="font-semibold text-brand-dark">{t.nextSteps}</p>
        <p className="mt-1 text-sm text-gray-700">{t.nextStepsBody}</p>
      </div>
    </main>
  );
}

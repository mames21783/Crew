import Link from "next/link";
import { listCustomers } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { formatPhone } from "@/lib/phone";
import { PageHeader } from "@/components/PageHeader";
import { ChevronRightIcon, PlusIcon } from "@/components/Icons";

export default async function CustomersPage({ searchParams }: PageProps<"/customers">) {
  const { q } = await searchParams;
  const search = typeof q === "string" ? q : "";
  const { t } = await getT();
  const customers = await listCustomers(search);

  return (
    <main>
      <PageHeader
        title={t.customers}
        action={
          <Link href="/customers/new" aria-label={t.newCustomer}
            className="rounded-full bg-brand p-2.5 text-white shadow-sm active:bg-brand-dark">
            <PlusIcon className="h-5 w-5" />
          </Link>
        }
      />
      <form className="px-4" role="search">
        <input name="q" type="search" defaultValue={search} placeholder={t.searchCustomers}
          aria-label={t.searchCustomers} className="field-input" />
      </form>

      {customers.length === 0 ? (
        <div className="card mx-4 mt-4 text-center">
          <p className="text-gray-600">{search ? t.noMatches : t.noCustomers}</p>
          {!search && (
            <Link href="/customers/new" className="btn-primary mt-4">{t.newCustomer}</Link>
          )}
        </div>
      ) : (
        <ul className="card mx-4 mt-4 divide-y divide-gray-100 p-0">
          {customers.map((c) => (
            <li key={c.id}>
              <Link href={`/customers/${c.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-gray-50">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-light font-bold text-brand">
                  {c.name.trim().charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{c.name}</span>
                  <span className="block truncate text-sm text-gray-500">
                    {c.address || (c.phone ? formatPhone(c.phone) : "")}
                  </span>
                </span>
                <ChevronRightIcon className="h-5 w-5 text-gray-300" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

import Link from "next/link";
import { listCustomers } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { formatPhone } from "@/lib/phone";
import { PageHeader } from "@/components/PageHeader";
import { ChevronRightIcon, PlusIcon } from "@/components/Icons";
import { avatarColor, initials } from "@/lib/avatar";
import { CustomerTable } from "./CustomerTable";

export default async function CustomersPage({ searchParams }: PageProps<"/customers">) {
  const { q } = await searchParams;
  const search = typeof q === "string" ? q : "";
  const { t, lang } = await getT();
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
      <form className="px-4 lg:hidden" role="search">
        <input name="q" type="search" defaultValue={search} placeholder={t.searchCustomers}
          aria-label={t.searchCustomers} className="field-input" />
      </form>

      {customers.length === 0 ? (
        <div className="card mx-4 mt-4 text-center">
          <p className="text-gray-600">{search ? t.noMatches : t.noCustomers}</p>
          {!search && (
            <>
              <Link href="/customers/new" className="btn-primary mt-4">{t.newCustomer}</Link>
              <Link href="/import" className="btn-secondary mt-2" data-testid="import-link">📥 {t.importLink}</Link>
            </>
          )}
        </div>
      ) : (
        <>
        <div className="mx-4 hidden lg:block"><CustomerTable customers={customers} t={t} lang={lang} /></div>
        <ul className="mx-4 mt-3 space-y-2 lg:hidden">
          {customers.map((c) => (
            <li key={c.id}>
              <Link href={`/customers/${c.id}`} className="flex items-center gap-3 rounded-[14px] border border-line bg-white p-3 active:bg-[#f8faf9]">
                <span className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full font-bold text-white" style={{ background: avatarColor(c.name) }}>
                  {initials(c.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{c.name}</span>
                  <span className="block truncate text-sm text-muted">
                    {c.address || (c.phone ? formatPhone(c.phone) : "")}
                  </span>
                </span>
                <ChevronRightIcon className="h-5 w-5 text-[#b5bfba]" />
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/import" className="mx-4 mt-3 block text-center text-sm font-semibold text-brand" data-testid="import-link">
          📥 {t.importLink}
        </Link>
        </>
      )}
    </main>
  );
}

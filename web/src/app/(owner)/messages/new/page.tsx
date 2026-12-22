import Link from "next/link";
import { getCustomer, listCustomers, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { formatPhone, normalizePhone } from "@/lib/phone";
import { PageHeader } from "@/components/PageHeader";
import { ChevronRightIcon } from "@/components/Icons";
import { addPhoneAndChat } from "../actions";

/** "New message": pick a customer to write to. One with no cell number is asked for it first. */
export default async function NewMessagePage({ searchParams }: PageProps<"/messages/new">) {
  const query = await searchParams;
  const q = String(query.q ?? "").slice(0, 80);
  const pickedId = String(query.customer ?? "");
  const error = String(query.error ?? "");
  const { role } = await requireBusiness();
  const { t } = await getT();
  const picked = pickedId ? await getCustomer(pickedId) : null;
  const canSend = role === "owner" || role === "office";

  if (picked && !picked.archived) {
    return (
      <main key="add-phone" className="pb-6">
        <PageHeader title={t.newMessageTitle} backHref="/messages/new" backLabel={t.back} />
        <form action={addPhoneAndChat} className="card mx-4 space-y-3">
          <input type="hidden" name="$customer" value={picked.id} />
          <p className="font-semibold">{t.newMessageNeedsPhone.replace("{name}", picked.name)}</p>
          <label className="block text-sm font-semibold text-gray-700" htmlFor="phone">{t.newMessagePhoneLabel}</label>
          <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required defaultValue={picked.phone}
            placeholder="(914) 555-0123" className="field-input" />
          {error && (
            <p role="alert" className="text-sm font-medium text-red-600">{error === "phone" ? t.newMessagePhoneInvalid : t.chatErrOther}</p>
          )}
          {canSend ? <button className="btn-primary">{t.newMessageSaveAndOpen}</button> : <p className="text-sm text-muted">{t.chatSupportLocked}</p>}
        </form>
      </main>
    );
  }

  const customers = await listCustomers(q);
  return (
    <main key="pick-customer" className="pb-6">
      <PageHeader title={t.newMessageTitle} backHref="/messages" backLabel={t.back} />
      <form className="mx-4 mb-3" role="search">
        <input name="q" type="search" defaultValue={q} placeholder={t.newMessageSearch} aria-label={t.newMessageSearch} className="field-input" />
      </form>
      {customers.length === 0 ? (
        <div className="card mx-4 text-center">
          <p className="text-sm text-muted">{q ? t.newMessageNoMatch : t.newMessageNoCustomers}</p>
          <Link href="/customers/new" className="btn-primary mt-3">{t.newMessageAddCustomer}</Link>
        </div>
      ) : (
        <ul className="card mx-4 divide-y divide-gray-100 py-0">
          {customers.map((c) => {
            const hasPhone = Boolean(normalizePhone(c.phone));
            return (
              <li key={c.id}>
                <Link href={hasPhone ? `/messages/${c.id}` : `/messages/new?customer=${c.id}`} className="flex items-center gap-3 py-3 active:bg-gray-50">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-light font-bold text-brand-dark" aria-hidden="true">
                    {c.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{c.name}</span>
                    <span className={`block truncate text-sm ${hasPhone ? "text-muted" : "text-amber-700"}`}>
                      {hasPhone ? formatPhone(c.phone) : t.newMessageAddPhone}
                    </span>
                  </span>
                  <ChevronRightIcon className="h-4 w-4 text-gray-400" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

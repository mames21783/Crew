"use client";

import type { Dict, Lang } from "@/lib/dictionary";
import type { Customer } from "@/lib/data";
import type { CustomerSource } from "@/config/sources";
import { formatDay } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import { avatarColor, initials } from "@/lib/avatar";
import { DataTable, type Column } from "@/components/DataTable";

/** Laptop only: every customer in one table. The phone keeps the list. */
export function CustomerTable({ customers, t, lang }: { customers: Customer[]; t: Dict; lang: Lang }) {
  const source = (c: Customer) => (c.source ? t.sources[c.source as Exclude<CustomerSource, "">] ?? c.source : "");
  const columns: Column<Customer>[] = [
    {
      key: "name", label: t.customer, sort: (c) => c.name,
      cell: (c) => (
        <span className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold text-white" style={{ background: avatarColor(c.name) }} aria-hidden="true">
            {initials(c.name)}
          </span>
          {c.name}
        </span>
      ),
    },
    { key: "phone", label: t.phone, sort: (c) => c.phone, cell: (c) => <span className="whitespace-nowrap">{c.phone ? formatPhone(c.phone) : ""}</span> },
    { key: "email", label: t.email, sort: (c) => c.email, cell: (c) => <span className="line-clamp-1 max-w-[16rem] break-all">{c.email}</span> },
    { key: "address", label: t.address, sort: (c) => c.address, cell: (c) => <span className="line-clamp-1 max-w-[20rem]">{c.address}</span> },
    { key: "source", label: t.deskSource, sort: source, cell: (c) => <span className="text-muted">{source(c)}</span> },
    { key: "added", label: t.deskAdded, sort: (c) => c.created_at, cell: (c) => <span className="whitespace-nowrap text-muted">{formatDay(c.created_at, lang)}</span> },
  ];
  return (
    <DataTable testId="customer-table" rows={customers} columns={columns} rowKey={(c) => c.id} href={(c) => `/customers/${c.id}`}
      search={(c) => `${c.name} ${c.phone} ${c.phone.replace(/\D/g, "")} ${c.email} ${c.address}`}
      searchLabel={t.searchCustomers} allLabel={t.deskAll} emptyLabel={t.deskNoRows} countLabel={t.deskShowing}
      defaultSort={{ key: "name", desc: false }} />
  );
}

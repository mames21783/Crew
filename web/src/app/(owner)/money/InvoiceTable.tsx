"use client";

import type { Dict, Lang } from "@/lib/dictionary";
import type { Invoice } from "@/lib/data";
import { formatMoney } from "@/lib/money";
import { formatDay } from "@/lib/dates";
import { DataTable, type Column } from "@/components/DataTable";
import { InvoiceStatusBadge } from "./InvoiceList";

/** Laptop only: every invoice in one table. The phone keeps InvoiceList. */
export function InvoiceTable({ invoices, t, lang }: { invoices: Invoice[]; t: Dict; lang: Lang }) {
  const date = (i: Invoice) => i.paid_at ?? i.sent_at ?? i.created_at;
  const kind = (i: Invoice) => (i.kind === "deposit" ? t.kindDeposit : i.kind === "balance" ? t.kindBalance : t.deskInvoiceFull);
  const columns: Column<Invoice>[] = [
    { key: "customer", label: t.customer, sort: (i) => i.customers?.name ?? "", cell: (i) => i.customers?.name ?? "—" },
    { key: "number", label: "#", sort: (i) => i.number, cell: (i) => <span className="tabular-nums text-muted">{i.number}</span> },
    { key: "job", label: t.deskJob, sort: (i) => i.title, cell: (i) => <span className="line-clamp-1 max-w-[20rem]">{i.title || "—"}</span> },
    { key: "kind", label: t.deskType, sort: kind, cell: (i) => <span className="whitespace-nowrap">{kind(i)}</span> },
    { key: "status", label: t.deskStatus, sort: (i) => i.status, cell: (i) => <InvoiceStatusBadge status={i.status} t={t} /> },
    { key: "date", label: t.deskDate, sort: date, cell: (i) => <span className="whitespace-nowrap text-muted">{formatDay(date(i), lang)}</span> },
    { key: "total", label: t.total, num: true, sort: (i) => i.total_cents, cell: (i) => <b>{formatMoney(i.total_cents, lang)}</b> },
  ];
  return (
    <DataTable testId="invoice-table" rows={invoices} columns={columns} rowKey={(i) => i.id} href={(i) => `/invoices/${i.id}`}
      search={(i) => `${i.customers?.name ?? ""} ${i.number} #${i.number} ${i.title}`}
      filters={[
        { key: "open", label: t.invStatusOpen, test: (i) => i.status === "open" },
        { key: "processing", label: t.invStatusProcessing, test: (i) => i.status === "processing" },
        { key: "paid", label: t.invStatusPaid, test: (i) => i.status === "paid" },
        { key: "void", label: t.invStatusVoid, test: (i) => i.status === "void" },
      ]}
      searchLabel={t.deskSearch} allLabel={t.deskAll} emptyLabel={t.deskNoRows} countLabel={t.deskShowing}
      sumLabel={t.deskSum} sum={(rows) => formatMoney(rows.filter((i) => i.status !== "void").reduce((n, i) => n + i.total_cents, 0), lang)}
      defaultSort={{ key: "date", desc: true }} />
  );
}

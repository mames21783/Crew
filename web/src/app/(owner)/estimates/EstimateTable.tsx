"use client";

import type { Dict, Lang } from "@/lib/dictionary";
import type { Estimate } from "@/lib/data";
import { formatMoney } from "@/lib/money";
import { formatDay } from "@/lib/dates";
import { DataTable, type Column } from "@/components/DataTable";
import { jobTotal } from "@/lib/change-orders";
import { ChangeLines } from "./ChangeLines";
import { StatusBadge } from "./StatusBadge";

/** Laptop only: every estimate in one table. The phone keeps EstimateList. */
export function EstimateTable({ estimates, t, lang }: { estimates: Estimate[]; t: Dict; lang: Lang }) {
  const date = (e: Estimate) => e.sent_at ?? e.created_at;
  const columns: Column<Estimate>[] = [
    { key: "customer", label: t.customer, sort: (e) => e.customers?.name ?? "", cell: (e) => e.customers?.name ?? "—" },
    { key: "number", label: "#", sort: (e) => e.number, cell: (e) => <span className="tabular-nums text-muted">{e.number}</span> },
    { key: "job", label: t.deskJob, sort: (e) => e.title, cell: (e) => <><span className="line-clamp-1 max-w-[22rem]">{e.title || "—"}</span><ChangeLines estimate={e} t={t} lang={lang} /></> },
    { key: "status", label: t.deskStatus, sort: (e) => e.status, cell: (e) => <StatusBadge status={e.status} t={t} /> },
    { key: "date", label: t.deskDate, sort: (e) => date(e), cell: (e) => <span className="whitespace-nowrap text-muted">{formatDay(date(e), lang)}</span> },
    { key: "total", label: t.total, num: true, sort: (e) => jobTotal(e), cell: (e) => <b>{formatMoney(jobTotal(e), lang)}</b> },
  ];
  return (
    <DataTable testId="estimate-table" rows={estimates} columns={columns} rowKey={(e) => e.id} href={(e) => `/estimates/${e.id}`}
      search={(e) => `${e.customers?.name ?? ""} ${e.number} #${e.number} ${e.title}`}
      filters={[
        { key: "draft", label: t.statusDraft, test: (e) => e.status === "draft" },
        { key: "sent", label: t.statusSent, test: (e) => e.status === "sent" },
        { key: "accepted", label: t.statusAccepted, test: (e) => e.status === "accepted" },
        { key: "declined", label: t.statusDeclined, test: (e) => e.status === "declined" },
      ]}
      searchLabel={t.deskSearch} allLabel={t.deskAll} emptyLabel={t.deskNoRows} countLabel={t.deskShowing}
      sumLabel={t.deskSum} sum={(rows) => formatMoney(rows.reduce((n, e) => n + jobTotal(e), 0), lang)}
      defaultSort={{ key: "date", desc: true }} />
  );
}

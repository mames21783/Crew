import Link from "next/link";
import type { Dict, Lang } from "@/lib/dictionary";
import type { Invoice, InvoiceStatus, PaidMethod } from "@/lib/data";
import { formatMoney } from "@/lib/money";
import { ChevronRightIcon } from "@/components/Icons";

const styles: Record<InvoiceStatus, string> = {
  open: "bg-amber-100 text-amber-800",
  processing: "bg-blue-100 text-blue-800",
  paid: "bg-brand-light text-brand-dark",
  void: "bg-[#eef1ef] text-muted",
};

export function InvoiceStatusBadge({ status, t }: { status: InvoiceStatus; t: Dict }) {
  const label = {
    open: `⏳ ${t.invStatusOpen}`,
    processing: `🏦 ${t.invStatusProcessing}`,
    paid: `✓ ${t.invStatusPaid}`,
    void: `✕ ${t.invStatusVoid}`,
  }[status];
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-[3px] text-[11.5px] font-bold whitespace-nowrap ${styles[status]}`}>
      {label}
    </span>
  );
}

export function InvoiceList({ invoices, t, lang }: { invoices: Invoice[]; t: Dict; lang: Lang }) {
  return (
    <ul className="space-y-2">
      {invoices.map((i) => (
        <li key={i.id}>
          <Link href={`/invoices/${i.id}`} className="flex items-center gap-3 rounded-[14px] border border-line bg-white p-3 active:bg-[#f8faf9]">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{i.customers?.name}</span>
              <span className="mt-1 flex items-center gap-2 text-sm text-muted">
                <InvoiceStatusBadge status={i.status} t={t} />
                <span className="truncate">{t.invoiceNo}{i.number}{i.kind === "deposit" ? ` · ${t.kindDeposit}` : i.kind === "balance" ? ` · ${t.kindBalance}` : ""}{i.title ? ` · ${i.title}` : ""}</span>
              </span>
            </span>
            <span className="font-bold tabular-nums">{formatMoney(i.total_cents, lang)}</span>
            <ChevronRightIcon className="h-5 w-5 text-[#b5bfba]" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function methodLabel(method: PaidMethod | null, t: Dict) {
  return {
    card: t.methodCard, bank: t.methodBank, cash: t.methodCash, check: t.methodCheck,
    zelle: t.methodZelle, venmo: t.methodVenmo, other: t.methodOther,
  }[method ?? "other"];
}

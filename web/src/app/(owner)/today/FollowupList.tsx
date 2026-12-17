import Link from "next/link";
import type { Business } from "@/lib/data";
import type { Followup } from "@/lib/followups";
import { fill, type Dict, type Lang } from "@/lib/dictionary";
import { customerText } from "@/lib/estimate-text";
import { formatMoney } from "@/lib/money";
import { shareLinks } from "@/lib/share";
import { FollowupActions } from "./FollowupActions";

export function FollowupList({ items, business, origin, t, lang }: {
  items: Followup[];
  business: Business;
  origin: string;
  t: Dict;
  lang: Lang;
}) {
  return (
    <ul className="space-y-2">
      {items.map((f) => {
        const c = f.customer;
        const words = customerText[c?.language ?? "en"];
        const firstName = c?.name.trim().split(/\s+/)[0] ?? "";
        const url = `${origin}/${f.kind === "invoice" ? "i" : "e"}/${f.public_token}`;
        const write = f.kind === "invoice" ? words.followUpInvoice
          : f.expiresInDays !== null ? words.followUpEstimateExpiring : words.followUpEstimate;
        const body = write(firstName, business.name, url);
        const hasPhone = (c?.phone ?? "").replace(/\D/g, "").length >= 7;
        const { whatsappHref } = shareLinks(c, body, "");
        const href = f.kind === "invoice" ? `/invoices/${f.id}` : `/estimates/${f.id}`;
        return (
          <li key={`${f.kind}-${f.id}`} className="rounded-[14px] border border-line bg-white p-3">
            <Link href={href} className="flex items-start gap-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{c?.name ?? "—"}</span>
                <span className="mt-0.5 block truncate text-sm text-muted">
                  {f.kind === "invoice" ? t.todayInvoice : t.todayEstimate} #{f.number}
                  {f.title ? ` · ${f.title}` : ""} · {f.daysWaiting === 1 ? t.todayDay1 : fill(t.todayDays, f.daysWaiting)}
                </span>
                <span className="mt-1 flex flex-wrap gap-1.5 text-xs font-semibold">
                  {f.expiresInDays !== null && (
                    <span className="rounded-full bg-red-50 px-2 py-0.5 text-red-700">{f.expiresInDays <= 0 ? t.todayExpiresToday : f.expiresInDays === 1 ? t.todayExpiresTomorrow : fill(t.todayExpiresIn, f.expiresInDays)}</span>
                  )}
                  {f.viewed ? (
                    <span className="rounded-full bg-brand-light px-2 py-0.5 text-brand-dark">👀 {t.todayViewed}</span>
                  ) : (
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-gray-600">{t.todayNotViewed}</span>
                  )}
                </span>
              </span>
              <span className={`font-bold tabular-nums ${f.kind === "invoice" ? "text-amber-700" : ""}`}>
                {formatMoney(f.total_cents, lang)}
              </span>
            </Link>
            <FollowupActions kind={f.kind} id={f.id} whatsappHref={hasPhone ? whatsappHref : null}
              labels={{ message: t.todayWhatsApp, done: t.todayDone, noPhone: t.todayNoPhone }} />
          </li>
        );
      })}
    </ul>
  );
}

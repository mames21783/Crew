import Link from "next/link";
import type { Dict, Lang } from "@/lib/dictionary";
import type { Estimate } from "@/lib/data";
import { formatMoney } from "@/lib/money";
import { ChevronRightIcon } from "@/components/Icons";
import { jobTotal } from "@/lib/change-orders";
import { ChangeLines } from "./ChangeLines";
import { StatusBadge } from "./StatusBadge";

export function EstimateList({ estimates, t, lang, showCustomer = true }: {
  estimates: Estimate[];
  t: Dict;
  lang: Lang;
  showCustomer?: boolean;
}) {
  return (
    <ul className="space-y-2">
      {estimates.map((e) => (
        <li key={e.id}>
          <Link href={`/estimates/${e.id}`} className="flex items-center gap-3 rounded-[14px] border border-line bg-white p-3 active:bg-[#f8faf9]">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">
                {showCustomer ? e.customers?.name : e.title || `${t.estimateNo}${e.number}`}
              </span>
              <span className="mt-1 flex items-center gap-2 text-sm text-muted">
                <StatusBadge status={e.status} t={t} />
                <span className="truncate">
                  {t.estimateNo}{e.number}{showCustomer && e.title ? ` · ${e.title}` : ""}
                </span>
              </span>
              <ChangeLines estimate={e} t={t} lang={lang} />
            </span>
            <span className="font-bold tabular-nums">{formatMoney(jobTotal(e), lang)}</span>
            <ChevronRightIcon className="h-5 w-5 text-[#b5bfba]" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

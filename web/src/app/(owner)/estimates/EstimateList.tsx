import Link from "next/link";
import type { Dict, Lang } from "@/lib/dictionary";
import type { Estimate } from "@/lib/data";
import { formatMoney } from "@/lib/money";
import { ChevronRightIcon } from "@/components/Icons";
import { StatusBadge } from "./StatusBadge";

export function EstimateList({ estimates, t, lang, showCustomer = true }: {
  estimates: Estimate[];
  t: Dict;
  lang: Lang;
  showCustomer?: boolean;
}) {
  return (
    <ul className="card divide-y divide-gray-100 p-0">
      {estimates.map((e) => (
        <li key={e.id}>
          <Link href={`/estimates/${e.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-gray-50">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">
                {showCustomer ? e.customers?.name : e.title || `${t.estimateNo}${e.number}`}
              </span>
              <span className="mt-0.5 flex items-center gap-2 text-sm text-gray-500">
                <StatusBadge status={e.status} t={t} />
                <span className="truncate">
                  {t.estimateNo}{e.number}{showCustomer && e.title ? ` · ${e.title}` : ""}
                </span>
              </span>
            </span>
            <span className="font-semibold tabular-nums">{formatMoney(e.total_cents, lang)}</span>
            <ChevronRightIcon className="h-5 w-5 text-gray-300" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

import Link from "next/link";
import type { Dict } from "@/lib/dictionary";
import { ownerDocTitle, signedMoney, type DocSummary } from "@/lib/customer-docs";
import { ChevronRightIcon } from "@/components/Icons";

const ICON = { sent: "⏳", signed: "✍️", complete: "✅", declined: "✖️", void: "🚫" } as const;

/** Change orders and agreements, each with where it stands. */
export function DocList({ docs, t, lang }: { docs: DocSummary[]; t: Dict; lang: "es" | "en" }) {
  if (!docs.length) return null;
  const label = { sent: t.docStatusSent, signed: t.docStatusSigned, complete: t.docStatusComplete, declined: t.docStatusDeclined, void: t.docStatusVoid };
  return (
    <ul className="space-y-2">
      {docs.map((d) => (
        <li key={d.id}>
          <Link href={`/documents/${d.id}`} className="flex items-center gap-3 rounded-[14px] border border-line bg-white p-3 active:bg-[#f8faf9]">
            <span className="text-lg" aria-hidden="true">{ICON[d.status]}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{ownerDocTitle(d, lang)}</span>
              <span className="block text-xs text-muted">{label[d.status]}</span>
            </span>
            {d.amount_cents !== null && <span className="font-bold tabular-nums">{signedMoney(d.amount_cents, lang)}</span>}
            <ChevronRightIcon className="h-4 w-4 text-[#b5bfba]" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

import Link from "next/link";
import { readDb } from "@/lib/data";
import { ownerDocTitle, signedMoney, type DocSummary } from "@/lib/customer-docs";
import type { Dict, Lang } from "@/lib/dictionary";
import { formatDay } from "@/lib/dates";
import { todayIso } from "@/lib/schedule";
import { formatMoney } from "@/lib/money";
import { ChevronRightIcon } from "@/components/Icons";

type Named = { name: string } | { name: string }[] | null;
const nameOf = (c: Named) => (Array.isArray(c) ? c[0]?.name : c?.name) ?? "";

export type SignedItem = { href: string; needsMe: boolean; customer: string; what: string; amount: string; /** They asked for another day (0066). */ reschedule?: boolean };

/**
 * What customers signed that still waits for the owner: documents without the owner's signature
 * (until they sign), and estimates accepted in the last week that haven't been billed or scheduled.
 * First, the customers who need another day for a job still ahead.
 */
export async function listSigned(businessId: string, t: Dict, lang: Lang): Promise<SignedItem[]> {
  const db = await readDb();
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const [docs, estimates, moves] = await Promise.all([
    db.from("customer_documents").select("id, kind, title, amount_cents, customers (name)")
      .eq("business_id", businessId).eq("status", "signed").order("signed_at", { ascending: false }).limit(20),
    db.from("estimates").select("id, number, total_cents, customers (name), invoices (status), jobs (status)")
      .eq("business_id", businessId).eq("status", "accepted").gte("responded_at", weekAgo)
      .order("responded_at", { ascending: false }).limit(20),
    db.from("jobs").select("id, title, day, customers (name)").eq("business_id", businessId).eq("status", "scheduled")
      .not("resched_at", "is", null).gte("day", todayIso()).order("day").limit(20),
  ]);
  if (moves.error) console.error("reschedule requests not read", moves.error.message);
  if (docs.error) console.error("signed documents not read", docs.error.message);
  if (estimates.error) console.error("accepted estimates not read", estimates.error.message);
  const toMove = (moves.data ?? []).map((j) => ({
    href: `/schedule/${j.id}`, needsMe: true, reschedule: true, customer: nameOf(j.customers as Named), what: j.title as string, amount: formatDay(j.day as string, lang),
  }));
  const toSign = (docs.data ?? []).map((d) => ({
    href: `/documents/${d.id}`, needsMe: true, customer: nameOf(d.customers as Named),
    what: ownerDocTitle(d as unknown as DocSummary, lang), amount: d.amount_cents === null ? "" : signedMoney(Number(d.amount_cents), lang),
  }));
  const accepted = (estimates.data ?? [])
    .filter((e) => !(e.invoices as { status: string }[]).some((i) => i.status !== "void") && !(e.jobs as { status: string }[]).some((j) => j.status !== "canceled"))
    .map((e) => ({
      href: `/estimates/${e.id}`, needsMe: false, customer: nameOf(e.customers as Named),
      what: `${t.estimateNo}${e.number}`, amount: formatMoney(Number(e.total_cents), lang),
    }));
  return [...toMove, ...toSign, ...accepted];
}

export function SignedCards({ items, t }: { items: SignedItem[]; t: Dict }) {
  if (!items.length) return null;
  return (
    <ul className="mt-3 space-y-2" data-testid="home-signed">
      {items.slice(0, 3).map((i) => (
        <li key={i.href}>
          <Link href={i.href} className={`flex items-center gap-3 rounded-2xl border px-3.5 py-3 ${i.needsMe
            ? "border-amber-400 bg-amber-50 text-amber-900 active:bg-amber-100" : "border-brand bg-brand-light text-brand-dark active:opacity-80"}`}>
            <span className="text-2xl" aria-hidden="true">{i.reschedule ? "📅" : i.needsMe ? "✍️" : "✅"}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold">{(i.reschedule ? t.reschedTitle : i.needsMe ? t.homeSignedDoc : t.homeSignedEstimate).replace("{name}", i.customer || t.customer)}</span>
              <span className="block text-[13px]">{i.what}{i.amount ? ` · ${i.amount}` : ""}</span>
            </span>
            <ChevronRightIcon className="h-4 w-4 shrink-0" />
          </Link>
        </li>
      ))}
      {items.length > 3 && <li className="px-1 text-[13px] font-semibold text-muted">{t.homeSignedMore.replace("{n}", String(items.length - 3))}</li>}
    </ul>
  );
}

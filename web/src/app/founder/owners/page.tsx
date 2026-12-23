import Link from "next/link";
import { requireFounder } from "@/lib/founder";
import { isPaying, loadSnapshot, type OwnerRow } from "@/lib/founder-data";
import { microsToCents } from "@/lib/costs";
import { siteOrigin } from "@/lib/origin";
import { InviteOwner } from "./InviteOwner";
import { PlanBadge, ago, shortDate, usd } from "../ui";

const FILTERS: { key: string; label: string; test: (o: OwnerRow) => boolean }[] = [
  { key: "all", label: "All", test: () => true },
  { key: "paying", label: "Paying", test: isPaying },
  { key: "pilot", label: "Pilot", test: (o) => o.status === "pilot" || o.status === "canceled" },
  { key: "comped", label: "Free plan", test: (o) => o.status === "comped" },
  { key: "problem", label: "Payment failed", test: (o) => o.status === "past_due" || o.status === "unpaid" },
  { key: "payments", label: "Stripe not finished", test: (o) => Boolean(o.stripe_account_id) && !o.payments_ready },
  {
    key: "quiet",
    label: "Quiet 3+ weeks",
    test: (o) => !o.last_active_at || o.last_active_at < new Date(Date.now() - 21 * 86_400_000).toISOString(),
  },
];

const SORTS: Record<string, (a: OwnerRow, b: OwnerRow) => number> = {
  newest: (a, b) => b.created_at.localeCompare(a.created_at),
  active: (a, b) => (b.last_active_at ?? "").localeCompare(a.last_active_at ?? ""),
  collected: (a, b) => b.collected_cents - a.collected_cents,
  cost: (a, b) => b.usage_month_micros - a.usage_month_micros,
  name: (a, b) => a.name.localeCompare(b.name),
};

export default async function OwnersPage({ searchParams }: PageProps<"/founder/owners">) {
  const { db } = await requireFounder();
  if (!db) return null;
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const filterKey = one(params.filter) || (one(params.plan) === "paying" ? "paying" : "all");
  const sortKey = one(params.sort) in SORTS ? one(params.sort) : "newest";
  const q = one(params.q).trim().toLowerCase();

  const snap = await loadSnapshot(db, 1);
  const filter = FILTERS.find((f) => f.key === filterKey) ?? FILTERS[0];
  const list = snap.owners
    .filter(filter.test)
    .filter((o) => !q || [o.name, o.owner_name, o.email, o.phone, o.login_phone, ...o.trades].some((v) => v?.toLowerCase().includes(q)))
    .sort(SORTS[sortKey]);
  const link = (changes: Record<string, string>) => {
    const p = new URLSearchParams({ filter: filterKey, sort: sortKey, ...(q ? { q } : {}), ...changes });
    return `/founder/owners?${p}`;
  };

  return (
    <main className="space-y-4">
      <InviteOwner origin={await siteOrigin()} />
      <div className="flex flex-wrap items-center gap-2">
        <form className="flex min-w-0 flex-1 gap-2">
          <input type="hidden" name="filter" value={filterKey} />
          <input type="hidden" name="sort" value={sortKey} />
          <input name="q" defaultValue={q} placeholder="Search name, email, phone, trade…" className="f-input min-w-0 flex-1" />
          <button className="f-btn">Search</button>
        </form>
        <a href="/founder/export" className="f-btn-light">⬇ Export CSV</a>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => {
          const n = snap.owners.filter(f.test).length;
          return (
            <Link key={f.key} href={link({ filter: f.key })}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${f.key === filterKey ? "bg-ink text-white" : "bg-white text-ink"}`}>
              {f.label} · {n}
            </Link>
          );
        })}
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="f-table">
          <thead>
            <tr>
              <th><Link href={link({ sort: "name" })}>Business</Link></th>
              <th>Plan</th>
              <th className="f-num"><Link href={link({ sort: "newest" })}>Joined</Link></th>
              <th className="f-num"><Link href={link({ sort: "active" })}>Last active</Link></th>
              <th className="f-num">Customers</th>
              <th className="f-num">Estimates</th>
              <th className="f-num"><Link href={link({ sort: "collected" })}>Collected</Link></th>
              <th className="f-num">Your fees</th>
              <th className="f-num"><Link href={link({ sort: "cost" })}>Cost (mo)</Link></th>
            </tr>
          </thead>
          <tbody>
            {list.map((o) => (
              <tr key={o.id}>
                <td className="max-w-[16rem]">
                  <Link href={`/founder/owners/${o.id}`} className="font-semibold text-brand">{o.name}</Link>
                  <span className="block truncate text-xs text-muted">{[o.owner_name, o.email].filter(Boolean).join(" · ") || "—"}</span>
                  {o.open_tickets > 0 && <span className="text-xs font-semibold text-red-700">💬 {o.open_tickets} waiting</span>}
                </td>
                <td>
                  <PlanBadge plan={o.plan} status={o.status} />
                  {o.founding_number && <span className="ml-1 text-xs text-muted">⭐#{o.founding_number}</span>}
                </td>
                <td className="f-num">{shortDate(o.created_at)}</td>
                <td className="f-num">{ago(o.last_active_at)}</td>
                <td className="f-num">{o.customers}</td>
                <td className="f-num">{o.estimates_sent}/{o.estimates}</td>
                <td className="f-num">{usd(o.collected_cents)}</td>
                <td className="f-num">{usd(o.fees_cents)}</td>
                <td className="f-num">{usd(microsToCents(o.usage_month_micros))}</td>
              </tr>
            ))}
            {list.length === 0 && (
              <tr><td colSpan={9} className="py-6 text-center text-muted">No owners match.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">Estimates shows sent / total. Collected counts every paid invoice (cash, check, card, bank).</p>

      <section id="stuck" className="card">
        <h2 className="font-bold">Signed in, never set up a business ({snap.stuck.length})</h2>
        <p className="mb-2 text-xs text-muted">These people got the sign-in code but stopped before naming their business. A quick call or text often gets them going.</p>
        {!snap.ready.authUsers ? (
          <p className="text-sm text-muted">Couldn&apos;t read sign-ins (check SUPABASE_SECRET_KEY).</p>
        ) : snap.stuck.length === 0 ? (
          <p className="text-sm text-muted">Nobody. 👍</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {snap.stuck.slice(0, 100).map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-x-3 py-1.5">
                <span className="font-medium">{u.email ?? u.phone ?? "—"}</span>
                <span className="text-xs text-muted">signed up {ago(u.created_at)}</span>
                {u.email && <a href={`mailto:${u.email}`} className="text-xs font-semibold text-brand">Email</a>}
                {u.phone && <a href={`https://wa.me/${u.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand">WhatsApp</a>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

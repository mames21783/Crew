import Link from "next/link";
import { requireFounder } from "@/lib/founder";
import { Notice, shortDate } from "../ui";

type Row = { id: string; business_id: string; owner_sign_name: string; business_name: string; status: string; owner_signed_at: string; cuadrix_signed_at: string | null; language: string };

function List({ items }: { items: Row[] }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((r) => (
        <li key={r.id}>
          <Link href={`/founder/agreements/${r.id}`} className="flex items-center gap-3 py-2.5 active:bg-gray-50">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{r.business_name}</span>
              <span className="block truncate text-xs text-muted">{r.owner_sign_name} · signed {shortDate(r.owner_signed_at)} · {r.language === "es" ? "Spanish" : "English"}</span>
            </span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${r.status === "complete" ? "bg-brand-light text-brand-dark" : "bg-amber-100 text-amber-900"}`}>
              {r.status === "complete" ? "Signed by both" : "Your turn"}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function AgreementsPage() {
  const { db } = await requireFounder();
  if (!db) return null;
  const [agreementsRes, businessesRes] = await Promise.all([
    db.from("cuadrix_agreements").select("id, business_id, owner_sign_name, business_name, status, owner_signed_at, cuadrix_signed_at, language")
      .neq("status", "void").order("owner_signed_at", { ascending: false }).limit(500),
    db.from("businesses").select("id, name, owner_name, created_at").order("created_at", { ascending: false }).limit(1000),
  ]);
  if (agreementsRes.error) {
    return <Notice>Run <code>0014_agreements.sql</code> in Supabase (SQL Editor) to turn on pilot agreements.</Notice>;
  }
  const rows = (agreementsRes.data ?? []) as Row[];
  const waiting = rows.filter((r) => r.status === "owner_signed");
  const done = rows.filter((r) => r.status === "complete");
  const signed = new Set(rows.map((r) => r.business_id));
  const unsigned = ((businessesRes.data ?? []) as { id: string; name: string; owner_name: string; created_at: string }[])
    .filter((b) => !signed.has(b.id) && !b.name.startsWith("Demo"));

  return (
    <main className="space-y-4">
      <p className="text-sm text-muted">
        Owners sign the pilot agreement in their app (Ajustes → Acuerdo con Cuadrix, or the card on Inicio). You counter-sign here, then you
        both can download the signed PDF. Plain-language template, not legal advice.
      </p>
      <section className="card">
        <h2 className="font-bold">Waiting for your signature ({waiting.length})</h2>
        {waiting.length ? <List items={waiting} /> : <p className="py-2 text-sm text-muted">Nothing to sign.</p>}
      </section>
      <section className="card">
        <h2 className="font-bold">Signed by both ({done.length})</h2>
        {done.length ? <List items={done} /> : <p className="py-2 text-sm text-muted">None yet.</p>}
      </section>
      <section className="card">
        <h2 className="font-bold">Haven&apos;t signed yet ({unsigned.length})</h2>
        <ul className="divide-y divide-line">
          {unsigned.map((b) => (
            <li key={b.id} className="py-2 text-sm">
              <Link href={`/founder/owners/${b.id}`} className="font-semibold text-brand">{b.name}</Link>
              <span className="text-muted"> · {b.owner_name || "no name"} · joined {shortDate(b.created_at)}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

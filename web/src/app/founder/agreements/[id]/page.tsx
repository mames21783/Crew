import Link from "next/link";
import { notFound } from "next/navigation";
import { getViewer } from "@/lib/data";
import { requireFounder } from "@/lib/founder";
import { deviceLabel, esignConsent, stampET } from "@/lib/esign/common";
import { loadAgreementEvents, parseStored, type PilotAgreementRow } from "@/lib/pilot-agreement";
import { SignaturePad } from "@/components/SignaturePad";
import { Notice } from "../../ui";
import { countersignAgreement, voidAgreement } from "../actions";

export default async function AgreementDetail({ params, searchParams }: PageProps<"/founder/agreements/[id]">) {
  const { db } = await requireFounder();
  if (!db) return null;
  const { id } = await params;
  const { error, wa } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data } = await db.from("cuadrix_agreements").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const row = data as PilotAgreementRow;
  const events = await loadAgreementEvents(db, row.id);
  const doc = parseStored(row.body);
  const initialed = new Set(row.owner_initialed.map((i) => i.clause));
  const viewer = await getViewer();

  return (
    <main className="mx-auto max-w-2xl space-y-4">
      <Link href="/founder/agreements" className="text-sm font-semibold text-brand">← All agreements</Link>
      <header className="flex flex-wrap items-center gap-2">
        <h2 className="flex-1 text-2xl font-extrabold tracking-tight">{row.business_name}</h2>
        <a href={`/founder/agreements/${row.id}/pdf`} target="_blank" className="f-btn-light">📄 PDF</a>
        <Link href={`/founder/owners/${row.business_id}`} className="f-btn-light">Owner page</Link>
      </header>
      {row.status === "void" && <Notice tone="bad">Voided. The owner can sign a new one.</Notice>}
      {row.status === "complete" && wa === "sent" && <Notice tone="good">📲 Signed copy sent to the owner on WhatsApp.</Notice>}
      {row.status === "complete" && typeof wa === "string" && wa !== "sent" && (
        <Notice tone="warn">
          {wa === "nophone"
            ? "The owner's business has no phone number, so no WhatsApp went out."
            : wa === "config" || wa === "template"
              ? "WhatsApp isn't ready yet (Twilio keys or the agreement_signed template in HQ → Settings), so no WhatsApp went out."
              : "WhatsApp didn't go through."}{" "}
          They still see it signed on their Home screen and can download the PDF.
        </Notice>
      )}

      <article className="card space-y-2 text-[15px] leading-relaxed">
        <h3 className="text-lg font-bold">{doc.title}</h3>
        <p>{doc.parties}</p>
        <ol className="space-y-2">
          {doc.clauses.map((c) => (
            <li key={c.n}>
              <strong>{c.n}. {c.heading}</strong> {c.body}
              {initialed.has(c.n) && <span className="ml-2 rounded border border-brand px-1.5 font-serif italic text-brand-dark">{row.owner_initials}</span>}
            </li>
          ))}
        </ol>
        <p className="text-sm text-muted">{doc.closing}</p>
      </article>

      <section className="card space-y-1 text-sm">
        <h3 className="font-bold">Owner signed</h3>
        {row.owner_signature_png
          // eslint-disable-next-line @next/next/no-img-element -- a small data URL, nothing to optimize
          ? <img src={row.owner_signature_png} alt="Owner's drawn signature" className="h-20 rounded bg-white" />
          : <p className="font-serif text-2xl italic">{row.owner_sign_name}</p>}
        <p>{row.owner_sign_name} · {row.owner_email} · {stampET(row.owner_signed_at)}</p>
        <p className="text-xs text-muted">IP {row.owner_ip || "?"} · {deviceLabel(row.owner_user_agent)} · SHA-256 {row.body_sha256.slice(0, 16)}…</p>
      </section>

      {row.status === "complete" && row.cuadrix_signed_at && (
        <section className="card space-y-1 text-sm">
          <h3 className="font-bold">Cuadrix signed</h3>
          {row.cuadrix_signature_png
            // eslint-disable-next-line @next/next/no-img-element -- a small data URL, nothing to optimize
            ? <img src={row.cuadrix_signature_png} alt="Cuadrix's drawn signature" className="h-20 rounded bg-white" />
            : <p className="font-serif text-2xl italic">{row.cuadrix_sign_name}</p>}
          <p>{row.cuadrix_sign_name}{row.cuadrix_title ? `, ${row.cuadrix_title}` : ""} · {row.cuadrix_email} · {stampET(row.cuadrix_signed_at)}</p>
        </section>
      )}

      {row.status === "owner_signed" && (
        <form action={countersignAgreement} className="card space-y-3 border-2 border-ink">
          <input type="hidden" name="$id" value={row.id} />
          <h3 className="font-bold">✍️ Counter-sign for Cuadrix</h3>
          {error && <Notice tone="bad">Type your name and check the box.</Notice>}
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label htmlFor="sign_name" className="field-label">Your full name</label>
              <input id="sign_name" name="sign_name" required maxLength={120} className="f-input" autoComplete="name" />
            </div>
            <div>
              <label htmlFor="sign_title" className="field-label">Title</label>
              <input id="sign_title" name="sign_title" maxLength={120} className="f-input" defaultValue="Founder, Ames Capital Group LLC" />
            </div>
          </div>
          <SignaturePad name="signature" label="Sign with your finger (optional)" clearLabel="Clear" hint="If you don't draw, your typed name is your signature." />
          <p className="text-xs text-muted">{esignConsent("en")}</p>
          <label className="flex items-start gap-2 text-sm font-medium">
            <input type="checkbox" name="consent" required className="mt-0.5 h-5 w-5" />
            <span>I agree to sign electronically for Cuadrix (signed in as {viewer.email})</span>
          </label>
          <button className="f-btn w-full">Counter-sign</button>
        </form>
      )}

      <section className="card text-xs">
        <h3 className="mb-1 text-sm font-bold">Signing record</h3>
        <ul className="divide-y divide-line">
          {events.map((e) => (
            <li key={e.id} className="py-1">
              <span className="text-muted">{stampET(e.created_at)}</span> · {e.actor} {e.event}{e.detail ? ` (${e.detail})` : ""} · IP {e.ip || "?"} · {deviceLabel(e.user_agent)}
            </li>
          ))}
        </ul>
      </section>

      {row.status !== "void" && (
        <details className="card text-sm">
          <summary className="cursor-pointer font-semibold text-red-700">Void this agreement</summary>
          <form action={voidAgreement} className="mt-2 space-y-2">
            <input type="hidden" name="$id" value={row.id} />
            <input name="reason" maxLength={300} placeholder="Why (wrong name, new version…)" className="f-input" />
            <p className="text-xs text-muted">The owner will see the sign card again and can sign a new one. This one stays in the record.</p>
            <button className="f-btn-light text-red-700">Void</button>
          </form>
        </details>
      )}
    </main>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { getCustomer, listCustomerNotes, listEstimates, listInvoices, readDb, requireBusiness } from "@/lib/data";
import { after } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { summarizeQuietConversations } from "@/lib/chat-summary";
import { listDocs } from "@/lib/customer-docs";
import { DocList } from "../../documents/DocList";
import { customerHistory, customerTotals, type HistoryEvent } from "@/lib/customer-history";
import { formatMoney } from "@/lib/money";
import type { Dict, Lang } from "@/lib/dictionary";
import { getT } from "@/lib/i18n";
import { formatPhone } from "@/lib/phone";
import { PageHeader } from "@/components/PageHeader";
import { ChatIcon, MapIcon, PhoneIcon } from "@/components/Icons";
import { DeleteCustomerButton } from "./DeleteCustomerButton";
import { DeleteNoteButton, NoteForm } from "./NoteForm";
import { jobsFor } from "@/lib/jobs";
import { JobCard } from "../../schedule/JobCard";
import { formatDay } from "@/lib/dates";
import { listEstimatePhotos } from "@/lib/estimate-photos";

function shortDate(iso: string, lang: Lang) {
  return formatDay(iso, lang);
}

function eventView(e: HistoryEvent, t: Dict): { icon: string; label: string; href: string | null } {
  switch (e.type) {
    case "estimate_draft": return { icon: "📝", label: `${t.historyEstimateDraft} #${e.number}`, href: `/estimates/${e.id}` };
    case "estimate_sent": return { icon: "📤", label: `${t.historyEstimateSent} #${e.number}`, href: `/estimates/${e.id}` };
    case "estimate_accepted": return { icon: "✅", label: `${t.historyEstimateAccepted} #${e.number}`, href: `/estimates/${e.id}` };
    case "estimate_declined": return { icon: "✕", label: `${t.historyEstimateDeclined} #${e.number}`, href: `/estimates/${e.id}` };
    case "invoice": return { icon: "🧾", label: `${t.historyInvoice} #${e.number}`, href: `/invoices/${e.id}` };
    case "paid": return { icon: "💵", label: `${t.historyPaid} · ${t.historyInvoice} #${e.number}`, href: `/invoices/${e.id}` };
    case "note": return { icon: "🗒️", label: t.historyNote, href: null };
  }
}

export default async function CustomerPage({ params }: PageProps<"/customers/[id]">) {
  const { id } = await params;
  const { t, lang } = await getT();
  const customer = await getCustomer(id);
  if (!customer || customer.archived) notFound();
  const { business, role } = await requireBusiness();
  const admin = adminClient();
  // A quiet WhatsApp chat gets its summary saved in this customer's notes (shown next visit).
  if (admin && role !== "support") after(() => summarizeQuietConversations(admin, business.id, customer.id).catch((e) => console.error("summary failed", e)));
  const [estimates, invoices, notes, docs, jobs] = await Promise.all([
    listEstimates(customer.id), listInvoices(customer.id),
    listCustomerNotes(customer.id).catch((error) => { console.error("listCustomerNotes failed", error); return []; }),
    readDb().then((db) => listDocs(db, { customerId: customer.id })),
    jobsFor({ customerId: customer.id }).catch(() => []),
  ]);
  const photos = await readDb().then((db) => listEstimatePhotos(db, estimates.map((e) => e.id))) ?? [];
  const estimateNumber = new Map(estimates.map((e) => [e.id, e.number]));
  const history = customerHistory(estimates, invoices, notes);
  const totals = customerTotals(estimates, invoices);

  const tel = customer.phone.replace(/[^\d+]/g, "");
  const actions = [
    { label: t.call, href: tel ? `tel:${tel}` : null, Icon: PhoneIcon },
    { label: t.text, href: tel ? `sms:${tel}` : null, Icon: ChatIcon },
    { label: t.chatOpen, href: `/messages/${customer.id}`, Icon: ChatIcon },
    {
      label: t.directions,
      href: customer.address
        ? `https://maps.google.com/?q=${encodeURIComponent(customer.address)}`
        : null,
      Icon: MapIcon,
    },
  ];

  return (
    <main>
      <PageHeader
        title={customer.name}
        backHref="/customers"
        backLabel={t.back}
        action={
          <Link href={`/customers/${customer.id}/edit`}
            className="rounded-full px-3 py-1.5 font-semibold text-brand active:bg-black/5">
            {t.edit}
          </Link>
        }
      />
      <div className="grid grid-cols-4 gap-2 px-4">
        {actions.map(({ label, href, Icon }) =>
          href ? (
            <a key={label} href={href} target={href.startsWith("http") ? "_blank" : undefined}
              rel="noreferrer" className="card flex flex-col items-center py-3 text-brand active:bg-gray-50">
              <Icon className="h-6 w-6" />
              <span className="mt-1 text-sm font-semibold">{label}</span>
            </a>
          ) : (
            <span key={label} className="card flex flex-col items-center py-3 text-gray-300">
              <Icon className="h-6 w-6" />
              <span className="mt-1 text-sm font-semibold">{label}</span>
            </span>
          ),
        )}
      </div>

      <Link href={`/call?customer=${customer.id}`} data-testid="translated-call"
        className="card mx-4 mt-2 flex items-center gap-3 py-3 text-brand active:bg-gray-50">
        <PhoneIcon className="h-6 w-6 shrink-0" />
        <span>
          <span className="block font-semibold">{t.callOpen}</span>
          <span className="block text-sm text-gray-600">{t.callOpenHelp}</span>
        </span>
      </Link>

      <dl className="card mx-4 mt-4 space-y-3">
        {[
          [t.phone, customer.phone ? formatPhone(customer.phone) : ""],
          [t.address, customer.address],
          [t.email, customer.email],
          [t.customerLanguage, customer.language === "es" ? t.langSpanish : t.langEnglish],
          [t.sourceLabel, customer.source ? t.sources[customer.source] : ""],
          [t.notes, customer.notes],
        ]
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{label}</dt>
              <dd className="mt-0.5 whitespace-pre-wrap">{value}</dd>
            </div>
          ))}
      </dl>

      {(totals.paid > 0 || totals.owed > 0 || totals.jobs > 0) && (
        <div className="mx-4 mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            [t.totalPaid, formatMoney(totals.paid, lang).replace(/\.00$/, ""), "text-brand"],
            [t.stillOwed, formatMoney(totals.owed, lang).replace(/\.00$/, ""), totals.owed > 0 ? "text-amber-700" : ""],
            [t.jobsWon, String(totals.jobs), ""],
          ].map(([label, value, color]) => (
            <div key={label} className="rounded-[14px] border border-line bg-white p-2.5">
              <p className={`text-[17px] font-extrabold tabular-nums ${color}`}>{value}</p>
              <p className="text-[11.5px] font-semibold text-muted">{label}</p>
            </div>
          ))}
        </div>
      )}

      {photos.length > 0 && (
        <section className="mx-4 mt-6" data-testid="customer-job-photos">
          <h2 className="text-lg font-bold">{t.photosOfJobs}</h2>
          <ul className="mt-2 flex gap-2 overflow-x-auto pb-1">
            {photos.map((p) => (
              <li key={p.id} className="w-32 shrink-0">
                <Link href={`/estimates/${p.estimate_id}`} className="block">
                  {p.url
                    // eslint-disable-next-line @next/next/no-img-element -- a signed private link
                    ? <img src={p.url} alt={p.caption || t.photosTitle} className="aspect-[4/3] w-full rounded-lg border border-line object-cover" />
                    : <span className="grid aspect-[4/3] place-items-center rounded-lg bg-gray-100" aria-hidden="true">🖼️</span>}
                  <span className="mt-0.5 block truncate text-xs text-muted">
                    {t.estimateNo}{estimateNumber.get(p.estimate_id)}{p.caption ? ` · ${p.caption}` : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="mx-4 mt-6 space-y-2" data-testid="customer-jobs">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{t.jobsTitle}</h2>
          {role !== "support" && (
            <Link href={`/schedule/new?customer=${customer.id}`} className="rounded-full px-3 py-1.5 text-sm font-semibold text-brand active:bg-black/5">+ {t.jobNew}</Link>
          )}
        </div>
        {jobs.length === 0 ? <p className="text-sm text-muted">{t.jobsNone}</p>
          : jobs.slice(0, 5).map((job) => <JobCard key={job.id} job={job} day={job.day} t={t} lang={lang} href={`/schedule/${job.id}`} />)}
      </section>

      <section className="mx-4 mt-6 space-y-2">
        <h2 className="text-lg font-bold">{t.docList}</h2>
        <DocList docs={docs} t={t} lang={lang} />
        {role !== "support" && (
          <Link href={`/documents/new?kind=agreement&customer=${customer.id}`}
            className="flex items-center gap-3 rounded-[14px] border border-dashed border-brand bg-white p-3 active:bg-[#f8faf9]">
            <span className="text-lg" aria-hidden="true">✍️</span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-brand">{t.docAgreementNew}</span>
              <span className="block text-xs text-muted">{t.docAgreementSub}</span>
            </span>
          </Link>
        )}
      </section>

      <section className="mx-4 mt-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-bold">{t.historyTitle}</h2>
          <Link href={`/estimates/new?customer=${customer.id}`}
            className="rounded-full px-3 py-1.5 text-sm font-semibold text-brand active:bg-black/5">
            + {t.newEstimate}
          </Link>
        </div>
        <NoteForm customerId={customer.id} labels={{ placeholder: t.notePh, add: t.addNote, saving: t.noteSaving }} />
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-muted">{t.historyEmpty}</p>
        ) : (
          <ol className="mt-3 space-y-2">
            {history.map((e) => {
              const v = eventView(e, t);
              const inner = (
                <>
                  <span className="mt-0.5 text-lg" aria-hidden="true">{v.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{v.label}</span>
                    {e.type === "note" ? (
                      <span className="block whitespace-pre-wrap text-sm text-gray-700">{e.body}</span>
                    ) : (
                      "title" in e && e.title && <span className="block truncate text-sm text-muted">{e.title}</span>
                    )}
                    <span className="block text-xs text-muted">{shortDate(e.at, lang)}</span>
                  </span>
                  {"total_cents" in e && (
                    <span className={`font-bold tabular-nums ${e.type === "paid" ? "text-brand" : ""}`}>
                      {formatMoney(e.total_cents, lang)}
                    </span>
                  )}
                </>
              );
              return (
                <li key={`${e.type}-${e.id}`}>
                  {v.href ? (
                    <Link href={v.href} className="flex items-start gap-3 rounded-[14px] border border-line bg-white p-3 active:bg-[#f8faf9]">
                      {inner}
                    </Link>
                  ) : (
                    <div className="flex items-start gap-3 rounded-[14px] border border-line bg-amber-50/40 p-3">
                      {inner}
                      <DeleteNoteButton customerId={customer.id} noteId={e.id} label={t.deleteNote} />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <div className="px-4 pt-6">
        <DeleteCustomerButton id={customer.id} t={t} />
      </div>
    </main>
  );
}

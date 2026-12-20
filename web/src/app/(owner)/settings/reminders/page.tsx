import Link from "next/link";
import { readDb, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { siteOrigin } from "@/lib/origin";
import { PageHeader } from "@/components/PageHeader";
import { formatDayTime } from "@/lib/dates";
import { planForBusiness } from "@/lib/reminders-run";
import { whatsappConfigured } from "@/lib/whatsapp";
import { saveReminderSettings } from "./actions";

/** Ajustes → Recordatorios automáticos: three switches, what goes out tomorrow morning, and what went out. */
export default async function RemindersPage({ searchParams }: PageProps<"/settings/reminders">) {
  const { business, role } = await requireBusiness();
  const { t, lang } = await getT();
  const sp = await searchParams;
  const saved = sp.saved === "1";
  const bad = sp.bad === "link" ? "link" : sp.bad === "nolink" ? "nolink" : null;
  const db = await readDb();
  const [{ data: row, error }, { data: log }, origin] = await Promise.all([
    db.from("reminder_settings").select("*").eq("business_id", business.id).maybeSingle(),
    db.from("reminder_log").select("kind, ref_id, step, ok, error, sent_at").eq("business_id", business.id).order("sent_at", { ascending: false }).limit(20),
    siteOrigin(),
  ]);
  const settings = {
    estimates: Boolean(row?.estimates), invoices: Boolean(row?.invoices), appointments: Boolean(row?.appointments),
    reviews: Boolean(row?.reviews), review_link: String(row?.review_link ?? ""),
  };
  const anyOn = settings.estimates || settings.invoices || settings.appointments || settings.reviews;
  const next = anyOn && !error ? await planForBusiness(db, business.id, settings, lang, origin).catch(() => []) : [];
  const kindLabel = { estimate: t.remindKindEstimate, invoice: t.remindKindInvoice, appointment: t.remindKindAppointment, review: t.remindKindReview } as Record<string, string>;
  const canEdit = role === "owner" || role === "office";
  const toggles: ["estimates" | "invoices" | "appointments" | "reviews", string, string][] = [
    ["estimates", t.remindEstimates, t.remindEstimatesSub],
    ["invoices", t.remindInvoices, t.remindInvoicesSub],
    ["appointments", t.remindAppointments, t.remindAppointmentsSub],
    ["reviews", t.remindReviews, t.remindReviewsSub],
  ];

  return (
    <main className="pb-6">
      <PageHeader title={t.remindTitle} backHref="/settings" backLabel={t.back} />
      <div className="space-y-4 px-4">
        <p className="text-sm text-gray-700">{t.remindIntro}</p>
        {saved && <p role="status" className="rounded-xl bg-brand-light px-4 py-3 text-sm font-medium text-brand-dark">✓ {t.remindSaved}</p>}
        {bad && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{bad === "link" ? t.reviewLinkBad : t.reviewLinkNeeded}</p>}
        {!whatsappConfigured && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{t.remindNoWhatsapp}</p>}
        <form action={saveReminderSettings} className="card space-y-3" data-testid="reminder-settings">
          {toggles.map(([key, label, sub]) => (
            <label key={key} className="flex items-start gap-3">
              <input type="checkbox" name={key} defaultChecked={settings[key]} disabled={!canEdit} className="mt-1 h-5 w-5 accent-brand" />
              <span>
                <span className="block font-semibold">{label}</span>
                <span className="block text-sm text-muted">{sub}</span>
              </span>
            </label>
          ))}
          <label className="block border-t border-line pt-3">
            <span className="block text-sm font-semibold">⭐ {t.reviewLinkLabel}</span>
            <input name="review_link" type="url" inputMode="url" defaultValue={settings.review_link} disabled={!canEdit} data-testid="review-link"
              placeholder="https://g.page/r/..." className="field-input mt-1" />
            <span className="mt-1 block text-xs text-muted">{t.reviewLinkHelp}</span>
            {settings.review_link && <a href={settings.review_link} target="_blank" rel="noopener noreferrer" className="mt-1 block text-xs font-semibold text-brand">{t.reviewLinkTry} ↗</a>}
          </label>
          {canEdit && <button className="btn-primary w-full">{t.save}</button>}
        </form>

        {anyOn && (
          <section className="card" data-testid="reminder-next">
            <h2 className="font-bold">⏰ {t.remindNext}</h2>
            {next.length === 0 ? <p className="mt-1 text-sm text-muted">{t.remindNoneDue}</p> : (
              <ul className="mt-2 space-y-2 text-sm">
                {next.map((r) => (
                  <li key={`${r.kind}-${r.refId}`} className="rounded-xl bg-page px-3 py-2">
                    <span className="block text-xs font-semibold text-muted">{kindLabel[r.kind]}{r.step > 1 ? ` · #${r.step}` : ""}</span>
                    {r.text}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-muted">{t.remindTranslated}</p>
          </section>
        )}

        {(log ?? []).length > 0 && (
          <section className="card">
            <h2 className="font-bold">{t.remindSent}</h2>
            <ul className="mt-2 divide-y divide-line text-sm">
              {(log ?? []).map((l) => (
                <li key={`${l.kind}-${l.ref_id}-${l.step}`} className="flex justify-between gap-2 py-1.5">
                  <span>{l.ok ? "✓" : "⚠️"} {kindLabel[l.kind as string]}{l.step > 1 ? ` #${l.step}` : ""}</span>
                  <span className="text-muted">{formatDayTime(l.sent_at as string, lang)}</span>
                </li>
              ))}
            </ul>
            <Link href="/messages" className="mt-2 block text-sm font-semibold text-brand">{t.remindSeeChats} →</Link>
          </section>
        )}
      </div>
    </main>
  );
}

import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getEstimate, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { customerText } from "@/lib/estimate-text";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "../StatusBadge";
import { ShareButtons } from "./ShareButtons";
import { DeleteEstimateButton } from "./DeleteEstimateButton";

/** This site's own address, as the person is using it (works on Vercel and locally). */
async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

function formatDate(iso: string, lang: "es" | "en") {
  // Dates without a time are shown as that calendar day, not shifted by time zone.
  const date = iso.length === 10 ? new Date(`${iso}T12:00:00`) : new Date(iso);
  return date.toLocaleDateString(lang === "es" ? "es-US" : "en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default async function EstimatePage({ params }: PageProps<"/estimates/[id]">) {
  const { id } = await params;
  const { t, lang } = await getT();
  const [{ business }, estimate] = await Promise.all([requireBusiness(), getEstimate(id)]);
  if (!estimate) notFound();

  const customer = estimate.customers;
  const url = `${await siteOrigin()}/e/${estimate.public_token}`;
  const words = customerText[customer?.language ?? "en"];
  const firstName = customer?.name.trim().split(/\s+/)[0] ?? "";
  const body = words.textMessage(firstName, business.name, url);
  const tel = customer?.phone.replace(/[^\d+]/g, "") ?? "";
  // "?&body=" works on both iPhone and Android.
  const smsHref = tel ? `sms:${tel}?&body=${encodeURIComponent(body)}` : null;
  // WhatsApp wants digits with the country code; a 10-digit number is a US one.
  const waDigits = tel.replace(/\D/g, "");
  const waNumber = waDigits.length === 10 && !tel.startsWith("+") ? `1${waDigits}` : waDigits;
  const whatsappHref = `https://wa.me/${waNumber}?text=${encodeURIComponent(body)}`;
  const mailHref = `mailto:${encodeURIComponent(customer?.email ?? "")}?subject=${encodeURIComponent(words.emailSubject(business.name, estimate.number))}&body=${encodeURIComponent(body)}`;
  const answered = estimate.status === "accepted" || estimate.status === "declined";

  return (
    <main className="pb-6">
      <PageHeader
        title={`${t.estimateNo}${estimate.number}`}
        backHref="/estimates"
        backLabel={t.back}
        action={
          !answered && (
            <Link href={`/estimates/${estimate.id}/edit`}
              className="rounded-full px-3 py-1.5 font-semibold text-brand active:bg-black/5">
              {t.edit}
            </Link>
          )
        }
      />

      <div className="card mx-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {customer && (
              <Link href={`/customers/${customer.id}`} className="block truncate text-lg font-bold text-brand">
                {customer.name}
              </Link>
            )}
            {estimate.title && <p className="text-gray-700">{estimate.title}</p>}
          </div>
          <StatusBadge status={estimate.status} t={t} />
        </div>
        {estimate.responded_at && (
          <p className="mt-2 text-sm text-gray-600">
            {estimate.status === "accepted" ? t.acceptedBy : t.declinedBy} {estimate.responder_name} ·{" "}
            {formatDate(estimate.responded_at, lang)}
          </p>
        )}
        {!estimate.responded_at && estimate.viewed_at && (
          <p className="mt-2 text-sm text-gray-600">
            {t.viewedByCustomer} · {formatDate(estimate.viewed_at, lang)}
          </p>
        )}
      </div>

      <ul className="card mx-4 mt-3 divide-y divide-gray-100 py-1">
        {estimate.estimate_items.map((item) => (
          <li key={item.id} className="flex gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="whitespace-pre-wrap">{item.description}</p>
              {item.description_customer && (
                <p className="text-sm text-gray-500">{item.description_customer}</p>
              )}
              {item.quantity !== 1 && (
                <p className="text-sm text-gray-500 tabular-nums">
                  {item.quantity} × {formatMoney(item.unit_price_cents, lang)}
                </p>
              )}
            </div>
            <p className="font-semibold tabular-nums">
              {formatMoney(Math.round(item.quantity * item.unit_price_cents), lang)}
            </p>
          </li>
        ))}
      </ul>

      <dl className="card mx-4 mt-3 space-y-1">
        {(estimate.tax_cents > 0 || estimate.discount_cents > 0) && (
          <div className="flex justify-between text-gray-600">
            <dt>{t.subtotal}</dt><dd className="tabular-nums">{formatMoney(estimate.subtotal_cents, lang)}</dd>
          </div>
        )}
        {estimate.discount_cents > 0 && (
          <div className="flex justify-between text-brand-dark">
            <dt>{t.discount}{estimate.discount_kind === "percent" ? ` (${estimate.discount_value}%)` : ""}</dt>
            <dd className="tabular-nums">−{formatMoney(estimate.discount_cents, lang)}</dd>
          </div>
        )}
        {estimate.tax_cents > 0 && (
          <div className="flex justify-between text-gray-600">
            <dt>{t.tax} ({estimate.tax_percent}%)</dt>
            <dd className="tabular-nums">{formatMoney(estimate.tax_cents, lang)}</dd>
          </div>
        )}
        <div className="flex justify-between text-xl font-bold">
          <dt>{t.total}</dt><dd className="tabular-nums">{formatMoney(estimate.total_cents, lang)}</dd>
        </div>
        {estimate.valid_until && (
          <p className="pt-1 text-sm text-gray-500">{t.validUntil}: {formatDate(estimate.valid_until, lang)}</p>
        )}
      </dl>

      {(estimate.message || estimate.notes) && (
        <dl className="card mx-4 mt-3 space-y-3">
          {estimate.message && (
            <div>
              <dt className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{t.messageToCustomer}</dt>
              <dd className="mt-0.5 whitespace-pre-wrap">{estimate.message}</dd>
            </div>
          )}
          {estimate.notes && (
            <div>
              <dt className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{t.privateNotes}</dt>
              <dd className="mt-0.5 whitespace-pre-wrap">{estimate.notes}</dd>
            </div>
          )}
        </dl>
      )}

      <div className="mx-4 mt-4">
        {answered ? (
          <>
            <p className="text-sm text-gray-600">{t.estimateFinal}</p>
            <a href={url} target="_blank" rel="noreferrer" className="btn-secondary mt-3">{t.seeAsCustomer}</a>
          </>
        ) : (
          <ShareButtons id={estimate.id} url={url} whatsappHref={whatsappHref} smsHref={smsHref} mailHref={mailHref} t={t} />
        )}
      </div>

      <div className="px-4 pt-4">
        <DeleteEstimateButton id={estimate.id} t={t} />
      </div>
    </main>
  );
}

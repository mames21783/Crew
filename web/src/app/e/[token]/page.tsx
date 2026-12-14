import type { Metadata } from "next";
import { customerText } from "@/lib/estimate-text";
import { formatMoney } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { getPublicEstimate } from "./data";
import { ResponseForm } from "./ResponseForm";
import { PrintButton } from "./PrintButton";

export async function generateMetadata({ params }: PageProps<"/e/[token]">): Promise<Metadata> {
  const { token } = await params;
  const estimate = await getPublicEstimate(token);
  return {
    title: estimate ? `${customerText[estimate.customer.language].estimate} #${estimate.number} · ${estimate.business.name}` : "Estimate",
    robots: { index: false, follow: false },
  };
}

function formatDate(iso: string, lang: "es" | "en") {
  const date = iso.length === 10 ? new Date(`${iso}T12:00:00`) : new Date(iso);
  return date.toLocaleDateString(lang === "es" ? "es-US" : "en-US", { month: "long", day: "numeric", year: "numeric" });
}

export default async function PublicEstimatePage({ params }: PageProps<"/e/[token]">) {
  const { token } = await params;
  const estimate = await getPublicEstimate(token);

  if (!estimate) {
    return (
      <main className="mx-auto max-w-xl px-5 py-16 text-center">
        <p className="text-gray-700">{customerText.en.notFound}</p>
        <p className="mt-2 text-gray-500">{customerText.es.notFound}</p>
      </main>
    );
  }

  const lang = estimate.customer.language;
  const words = customerText[lang];
  const { business, customer } = estimate;
  const answered = estimate.status === "accepted" || estimate.status === "declined";

  return (
    <main lang={lang} className="mx-auto max-w-xl px-4 pt-[max(env(safe-area-inset-top),1.5rem)] pb-12 print:pt-0">
      {estimate.preview && (
        <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800 print:hidden">
          {words.preview}
        </p>
      )}

      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-2xl font-extrabold tracking-tight">{business.name}</p>
          {business.phone && (
            <a href={`tel:${business.phone.replace(/[^\d+]/g, "")}`} className="text-brand">
              {formatPhone(business.phone)}
            </a>
          )}
        </div>
        <div className="text-right">
          <p className="text-sm font-semibold text-gray-500 uppercase">{words.estimate}</p>
          <p className="text-lg font-bold">#{estimate.number}</p>
        </div>
      </header>

      <section className="card mt-5">
        <p className="text-xs font-semibold text-gray-500 uppercase">{words.preparedFor}</p>
        <p className="font-semibold">{customer.name}</p>
        {customer.address && <p className="text-gray-600">{customer.address}</p>}
        {estimate.title && <p className="mt-3 text-lg font-bold">{estimate.title}</p>}
        {estimate.message && <p className="mt-2 whitespace-pre-wrap text-gray-700">{estimate.message}</p>}
      </section>

      <section className="card mt-3">
        <table className="w-full text-left">
          <thead>
            <tr className="text-xs text-gray-500 uppercase">
              <th className="pb-2 font-semibold">{words.description}</th>
              <th className="pb-2 text-right font-semibold">{words.amount}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {estimate.items.map((item, index) => (
              <tr key={index} className="align-top">
                <td className="py-2.5 pr-3">
                  <p className="whitespace-pre-wrap">{item.description}</p>
                  {item.quantity !== 1 && (
                    <p className="text-sm text-gray-500 tabular-nums">
                      {item.quantity} × {formatMoney(item.unit_price_cents, lang)}
                    </p>
                  )}
                </td>
                <td className="py-2.5 text-right font-semibold tabular-nums">
                  {formatMoney(Math.round(item.quantity * item.unit_price_cents), lang)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="mt-2 space-y-1 border-t border-gray-200 pt-3">
          {estimate.tax_cents > 0 && (
            <>
              <div className="flex justify-between text-gray-600">
                <dt>{words.subtotal}</dt><dd className="tabular-nums">{formatMoney(estimate.subtotal_cents, lang)}</dd>
              </div>
              <div className="flex justify-between text-gray-600">
                <dt>{words.tax} ({estimate.tax_percent}%)</dt>
                <dd className="tabular-nums">{formatMoney(estimate.tax_cents, lang)}</dd>
              </div>
            </>
          )}
          <div className="flex justify-between text-xl font-bold">
            <dt>{words.total}</dt><dd className="tabular-nums">{formatMoney(estimate.total_cents, lang)}</dd>
          </div>
        </dl>
        {estimate.valid_until && (
          <p className="mt-2 text-sm text-gray-500">{words.validUntil} {formatDate(estimate.valid_until, lang)}</p>
        )}
      </section>

      <section className="card mt-3">
        {answered ? (
          <p className={`font-semibold ${estimate.status === "accepted" ? "text-brand-dark" : "text-gray-700"}`}>
            {estimate.status === "accepted" ? words.acceptedBy : words.declinedBy} {estimate.responder_name}
            {estimate.responded_at && ` · ${formatDate(estimate.responded_at, lang)}`}
          </p>
        ) : (
          <ResponseForm token={token} disabled={estimate.preview} words={{
            acceptTitle: words.acceptTitle, yourName: words.yourName, accept: words.accept,
            decline: words.decline, thanksAccepted: words.thanksAccepted,
            thanksDeclined: words.thanksDeclined, nameNeeded: words.nameNeeded, tryAgain: words.tryAgain,
          }} />
        )}
      </section>

      {business.phone && (
        <p className="mt-4 text-center text-sm text-gray-600">
          {words.questions}{" "}
          <a href={`tel:${business.phone.replace(/[^\d+]/g, "")}`} className="font-semibold text-brand">
            {formatPhone(business.phone)}
          </a>
        </p>
      )}
      <div className="mt-2">
        <PrintButton label={words.print} />
      </div>
    </main>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { getCustomer, listEstimates } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { formatPhone } from "@/lib/phone";
import { PageHeader } from "@/components/PageHeader";
import { ChatIcon, MapIcon, PhoneIcon } from "@/components/Icons";
import { DeleteCustomerButton } from "./DeleteCustomerButton";
import { EstimateList } from "../../estimates/EstimateList";

export default async function CustomerPage({ params }: PageProps<"/customers/[id]">) {
  const { id } = await params;
  const { t, lang } = await getT();
  const customer = await getCustomer(id);
  if (!customer || customer.archived) notFound();
  const estimates = await listEstimates(customer.id);

  const tel = customer.phone.replace(/[^\d+]/g, "");
  const actions = [
    { label: t.call, href: tel ? `tel:${tel}` : null, Icon: PhoneIcon },
    { label: t.text, href: tel ? `sms:${tel}` : null, Icon: ChatIcon },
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
      <div className="grid grid-cols-3 gap-3 px-4">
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

      <dl className="card mx-4 mt-4 space-y-3">
        {[
          [t.phone, customer.phone ? formatPhone(customer.phone) : ""],
          [t.address, customer.address],
          [t.email, customer.email],
          [t.customerLanguage, customer.language === "es" ? t.langSpanish : t.langEnglish],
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

      <section className="mx-4 mt-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-bold">{t.estimates}</h2>
          <Link href={`/estimates/new?customer=${customer.id}`}
            className="rounded-full px-3 py-1.5 text-sm font-semibold text-brand active:bg-black/5">
            + {t.newEstimate}
          </Link>
        </div>
        {estimates.length > 0 && <EstimateList estimates={estimates} t={t} lang={lang} showCustomer={false} />}
      </section>

      <div className="px-4 pt-6">
        <DeleteCustomerButton id={customer.id} t={t} />
      </div>
    </main>
  );
}

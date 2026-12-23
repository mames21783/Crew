import Link from "next/link";
import { requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import { formatDay } from "@/lib/dates";
import { fill } from "@/lib/dictionary";
import { listPapers } from "@/lib/papers-data";
import { paperStatus, type PaperKind } from "@/lib/papers";
import { todayIso } from "@/lib/schedule";
import { ChevronRightIcon } from "@/components/Icons";

/** Papers a trade business in New York usually keeps current, to add with one tap. */
const SUGGESTIONS: { kind: PaperKind; es: string; en: string }[] = [
  { kind: "insurance", es: "Seguro de responsabilidad general", en: "General liability insurance" },
  { kind: "workers_comp", es: "Workers' comp (o exención CE-200)", en: "Workers' comp (or CE-200 exemption)" },
  { kind: "workers_comp", es: "Seguro de incapacidad (DBL) de NY", en: "NY disability insurance (DBL)" },
  { kind: "license", es: "Licencia de Home Improvement del condado", en: "County home improvement license" },
  { kind: "vehicle", es: "Seguro del vehículo comercial", en: "Commercial auto insurance" },
  { kind: "vehicle", es: "Registro del vehículo", en: "Vehicle registration" },
  { kind: "certification", es: "Certificado EPA RRP (pintura con plomo)", en: "EPA RRP certificate (lead paint)" },
  { kind: "tax", es: "Certificado de impuesto de ventas de NY", en: "NY sales tax certificate" },
];

export default async function PapersPage({ searchParams }: PageProps<"/papers">) {
  const { role } = await requireBusiness();
  const { t, lang } = await getT();
  const saved = (await searchParams).saved === "1";
  const papers = await listPapers();
  const today = todayIso();
  const canEdit = role === "owner" || role === "office";
  const have = new Set(papers.map((p) => p.name.toLowerCase()));
  const badge = (expiresOn: string | null) => {
    const s = paperStatus(expiresOn, today);
    if (s.state === "expired") return <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">{t.paperExpired}</span>;
    if (s.state === "soon") return <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">{s.days === 0 ? t.paperToday : fill(t.paperInDays, s.days ?? 0)}</span>;
    if (s.state === "ok") return <span className="rounded-full bg-brand-light px-2 py-0.5 text-xs font-semibold text-brand-dark">✓ {t.paperOk}</span>;
    return <span className="text-xs text-muted">{t.paperNoDate}</span>;
  };

  return (
    <main className="pb-6">
      <PageHeader title={`📋 ${t.papersTitle}`} backHref="/settings?open=team" backLabel={t.back}
        action={canEdit ? <Link href="/papers/new" data-testid="paper-add" className="text-sm font-semibold text-brand">+ {t.paperAddShort}</Link> : undefined} />
      <div className="space-y-4 px-4">
        <p className="text-sm text-gray-700">{t.papersIntro}</p>
        {saved && <p role="status" className="rounded-xl bg-brand-light px-4 py-3 text-sm font-medium text-brand-dark">✓ {t.paperSaved}</p>}

        {papers.length > 0 && (
          <ul className="card divide-y divide-line p-0" data-testid="paper-list">
            {papers.map((p) => (
              <li key={p.id}>
                <Link href={`/papers/${p.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-gray-50">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{p.name}</span>
                    <span className="block text-xs text-muted">{t.paperKinds[p.kind]}{p.number ? ` · #${p.number}` : ""}{p.expires_on ? ` · ${t.paperExpiresShort} ${formatDay(p.expires_on, lang)}` : ""}</span>
                  </span>
                  {badge(p.expires_on)}
                </Link>
              </li>
            ))}
          </ul>
        )}

        {canEdit && (
          <section className="card">
            <h2 className="font-bold">{papers.length ? t.paperMore : t.paperStart}</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {SUGGESTIONS.filter((s) => !have.has(s[lang].toLowerCase())).map((s) => (
                <Link key={s.es} href={`/papers/new?kind=${s.kind}&name=${encodeURIComponent(s[lang])}`}
                  className="rounded-full border border-line bg-white px-3 py-1.5 text-sm active:bg-gray-50">+ {s[lang]}</Link>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">{t.paperWhatsappNote}</p>
          </section>
        )}

        <Link href="/papers/1099" data-testid="papers-1099" className="card flex items-center gap-3 active:bg-gray-50">
          <span className="text-xl" aria-hidden="true">🧾</span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{t.t1099Title}</span>
            <span className="block text-sm text-muted">{t.t1099Sub}</span>
          </span>
          <ChevronRightIcon className="h-5 w-5 text-[#b5bfba]" />
        </Link>
      </div>
    </main>
  );
}

import Link from "next/link";
import { FileButton } from "@/components/FileButton";
import { fileLabels } from "@/lib/shopping-labels";
import { requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import { todayIso } from "@/lib/schedule";

/** Exportar a QuickBooks: four files and where each goes. */
export default async function ExportPage({ searchParams }: PageProps<"/settings/export">) {
  await requireBusiness();
  const { t } = await getT();
  const thisYear = Number(todayIso().slice(0, 4));
  const asked = Number((await searchParams).year);
  const year = asked >= 2024 && asked <= thisYear ? asked : thisYear;
  const files: [string, string, string, string][] = [
    ["customers", "👥", t.qbCustomers, t.qbCustomersHow],
    ["invoices", "🧾", t.qbInvoices, t.qbInvoicesHow],
    ["payments", "💵", t.qbPayments, t.qbPaymentsHow],
    ["expenses", "📎", t.qbExpenses, t.qbExpensesHow],
  ];
  return (
    <main className="pb-6">
      <PageHeader title={`📤 ${t.qbTitle}`} backHref="/settings?open=team" backLabel={t.back} />
      <div className="space-y-4 px-4">
        <p className="text-sm text-gray-700">{t.qbIntro}</p>
        <div className="flex gap-2" role="group">
          {[thisYear - 1, thisYear].map((y) => (
            <Link key={y} href={`/settings/export?year=${y}`} aria-current={y === year ? "page" : undefined}
              className={y === year ? "btn-primary flex-1" : "btn-secondary flex-1"}>{y}</Link>
          ))}
        </div>
        <ul className="space-y-3" data-testid="qb-files">
          {files.map(([file, emoji, label, how]) => (
            <li key={file} className="card">
              <FileButton href={`/settings/export/${file}?year=${year}`} fallbackName={`cuadrix-${file}.csv`} labels={fileLabels(t)} testId={`qb-${file}`}
                className="flex w-full items-center gap-3 text-left font-semibold text-brand">
                <span className="text-xl" aria-hidden="true">{emoji}</span>
                <span className="flex-1">{label}{file === "customers" ? "" : ` ${year}`}</span>
                <span aria-hidden="true">⬇️</span>
              </FileButton>
              <p className="mt-1 text-sm text-muted">{how}</p>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted">{t.qbNote}</p>
      </div>
    </main>
  );
}

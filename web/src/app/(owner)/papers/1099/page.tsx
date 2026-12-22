import Link from "next/link";
import { FileButton } from "@/components/FileButton";
import { fileLabels } from "@/lib/shopping-labels";
import { requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import { formatMoney } from "@/lib/money";
import { fill } from "@/lib/dictionary";
import { formatHours, isDaily, rateCents } from "@/lib/hours";
import { threshold1099Cents } from "@/lib/papers";
import { yearTotals } from "@/lib/papers-data";
import { todayIso } from "@/lib/schedule";
import { saveTaxInfo } from "../actions";

/** What each person was paid this year (from the time clock), and who needs a 1099-NEC. */
export default async function Page1099({ searchParams }: PageProps<"/papers/1099">) {
  const { role } = await requireBusiness();
  const { t, lang } = await getT();
  const thisYear = Number(todayIso().slice(0, 4));
  const asked = Number((await searchParams).year);
  // In January, last year's 1099s are what's due.
  const defaultYear = todayIso().slice(5, 7) === "01" ? thisYear - 1 : thisYear;
  const year = asked >= 2024 && asked <= thisYear ? asked : defaultYear;
  const { rows } = await yearTotals(year);
  const canEdit = role === "owner" || role === "office";
  const need = rows.filter((r) => r.needs1099);
  const missingW9 = need.filter((r) => !r.w9_on_file);

  return (
    <main className="pb-6">
      <PageHeader title={`🧾 ${t.t1099Title}`} backHref="/papers" backLabel={t.back} />
      <div className="space-y-4 px-4">
        <div className="flex gap-2" role="group">
          {[thisYear - 1, thisYear].map((y) => (
            <Link key={y} href={`/papers/1099?year=${y}`} aria-current={y === year ? "page" : undefined}
              className={y === year ? "btn-primary flex-1" : "btn-secondary flex-1"}>{y}</Link>
          ))}
        </div>
        <p className="text-sm text-gray-700">{fill(t.t1099Intro, formatMoney(threshold1099Cents(year), lang).replace(/\.00$/, "")).replace("{year}", String(year)).replace("{due}", String(year + 1))}</p>

        {need.length > 0 && (
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900" data-testid="t1099-need">
            {fill(t.t1099Need, need.length)}{missingW9.length > 0 ? ` ${fill(t.t1099MissingW9, missingW9.length)}` : ""}
          </p>
        )}

        {rows.length === 0 ? <p className="card text-sm text-muted">{t.t1099Empty}</p> : (
          <ul className="space-y-3" data-testid="t1099-list">
            {rows.map((r) => (
              <li key={r.id} className="card">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">{r.name}</p>
                    <p className="text-xs text-muted">{isDaily(r) ? `${r.days} × ${formatMoney(rateCents(r), lang)}${t.crewPerDayShort}` : `${formatHours(r.hours, lang)} · ${formatMoney(r.hourly_cents, lang)}/h`}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold tabular-nums">{formatMoney(r.cents, lang)}</p>
                    {r.needs1099 && <p className="text-xs font-semibold text-amber-800">{t.t1099Needs}</p>}
                    {r.employee && <p className="text-xs text-muted">{t.t1099W2}</p>}
                  </div>
                </div>
                {canEdit && (
                  <form action={saveTaxInfo} className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-2 text-sm">
                    <input type="hidden" name="member" value={r.id} />
                    <select name="employee" defaultValue={r.employee ? "1" : "0"} className="field-input w-auto py-1" aria-label={t.t1099Type}>
                      <option value="0">{t.t1099Contractor}</option>
                      <option value="1">{t.t1099Employee}</option>
                    </select>
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" name="w9" defaultChecked={r.w9_on_file} className="h-5 w-5 accent-brand" /> {t.t1099W9}
                    </label>
                    <button className="ml-auto font-semibold text-brand">{t.save}</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}

        {rows.length > 0 && (
          <div><FileButton href={`/papers/1099/csv?year=${year}`} fallbackName={`1099-${year}.csv`} labels={fileLabels(t)} testId="t1099-csv" className="btn-secondary w-full">⬇️ {t.t1099Download}</FileButton></div>
        )}
        <p className="text-xs text-muted">{t.t1099Fine}</p>
      </div>
    </main>
  );
}

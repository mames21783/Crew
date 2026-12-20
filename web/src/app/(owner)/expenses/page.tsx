import Link from "next/link";
import { requireBusiness } from "@/lib/data";
import { listExpenses } from "@/lib/expenses";
import { listJobs } from "@/lib/jobs";
import { receiptUrl } from "@/lib/receipts";
import { getT } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { formatDay } from "@/lib/dates";
import { PageHeader } from "@/components/PageHeader";
import { addDays, todayIso } from "@/lib/schedule";
import { EXPENSE_CATEGORIES } from "@/lib/profit";
import { SupportLocked } from "../SupportLocked";
import { deleteExpense } from "./actions";

/** Gastos: this month's spending by kind, and every receipt. */
export default async function ExpensesPage({ searchParams }: PageProps<"/expenses">) {
  const { role } = await requireBusiness();
  if (role === "support") return <SupportLocked what="Expenses" />;
  const { t, lang } = await getT();
  const saved = (await searchParams).guardado === "1";
  const today = todayIso();
  const monthStart = `${today.slice(0, 7)}-01`;
  const [expenses, jobs] = await Promise.all([listExpenses({ from: addDays(today, -90) }), listJobs(addDays(today, -150), addDays(today, 60))]);
  const month = expenses.filter((e) => e.spent_on >= monthStart);
  const total = month.reduce((n, e) => n + e.amount_cents, 0);
  const byCategory = EXPENSE_CATEGORIES.map((c) => [c, month.filter((e) => e.category === c).reduce((n, e) => n + e.amount_cents, 0)] as const).filter(([, n]) => n > 0);
  const urls = await Promise.all(expenses.slice(0, 60).map((e) => receiptUrl(e.receipt_path)));
  const money = (c: number) => formatMoney(c, lang);

  return (
    <main className="pb-6">
      <PageHeader title={t.expensesTitle} backHref="/money" backLabel={t.back}
        action={<Link href="/expenses/new" className="rounded-full bg-brand px-3.5 py-2 text-sm font-bold text-white active:bg-brand-dark">📸 {t.expenseNew}</Link>} />
      <div className="space-y-4 px-4">
        {saved && <p role="status" className="rounded-xl bg-brand-light px-4 py-3 text-sm font-medium text-brand-dark">✓ {t.expenseSaved}</p>}
        <section className="card" data-testid="expenses-month">
          <p className="text-xs font-semibold tracking-wide text-muted uppercase">{t.expensesMonth}</p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight">{money(total)}</p>
          {byCategory.length > 0 && (
            <ul className="mt-2 space-y-1 text-sm">
              {byCategory.map(([c, n]) => (
                <li key={c} className="flex justify-between"><span>{t.expenseCategories[c]}</span><span className="font-semibold tabular-nums">{money(n)}</span></li>
              ))}
            </ul>
          )}
        </section>
        {expenses.length === 0 ? (
          <div className="card text-center text-sm text-muted">{t.expensesNone}</div>
        ) : (
          <ul className="card divide-y divide-line">
            {expenses.slice(0, 60).map((e, i) => (
              <li key={e.id} className="flex items-center gap-3 py-2.5" data-testid="expense-row">
                {urls[i] ? (
                  <a href={urls[i]!} target="_blank" rel="noreferrer" className="shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={urls[i]!} alt={t.receiptPhoto} className="h-11 w-11 rounded-lg object-cover" />
                  </a>
                ) : <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-page text-lg" aria-hidden="true">🧾</span>}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{e.vendor || t.expenseCategories[e.category]}</span>
                  <span className="block truncate text-xs text-muted">
                    {formatDay(e.spent_on, lang)} · {t.expenseCategories[e.category]}
                    {e.job_id && <> · <Link href={`/schedule/${e.job_id}`} className="text-brand">{jobs.find((j) => j.id === e.job_id)?.title ?? t.jobsTitle}</Link></>}
                    {e.crew_member_id ? ` · 👷` : ""}
                  </span>
                </span>
                <span className="font-bold tabular-nums">{money(e.amount_cents)}</span>
                <form action={deleteExpense}>
                  <input type="hidden" name="id" value={e.id} />
                  <button className="text-xs font-semibold text-red-600" aria-label={t.delete}>✕</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}

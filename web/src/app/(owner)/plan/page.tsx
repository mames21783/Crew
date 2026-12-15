import { getT } from "@/lib/i18n";
import { FEATURE_GROUPS } from "@/config/features";
import { PageHeader } from "@/components/PageHeader";

export default async function PlanPage() {
  const { t, lang } = await getT();
  return (
    <main className="pb-6">
      <PageHeader title={t.planTitle} backHref="/home" backLabel={t.back} />
      <div className="space-y-4 px-4">
        <p className="rounded-2xl bg-brand-light p-3.5 text-sm font-medium text-brand-dark">{t.planIntro}</p>
        {FEATURE_GROUPS.map((group) => (
          <section key={group.en} className="card">
            <h2 className="mb-1 text-[17px] font-bold">{group[lang]}</h2>
            <ul className="divide-y divide-line">
              {group.items.map((item) => (
                <li key={item.en} className="flex items-start gap-3 py-2.5">
                  <span className="text-xl leading-6" aria-hidden="true">{item.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{item[lang]}</span>
                    <span className="block text-xs text-muted">{lang === "es" ? item.whyEs : item.whyEn}</span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${item.ready ? "bg-brand-light text-brand-dark" : "bg-accent-light text-amber-800"}`}>
                    {item.ready ? t.planReady : t.planSoon}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}

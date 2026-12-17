import { listFollowups, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { siteOrigin } from "@/lib/origin";
import { PageHeader } from "@/components/PageHeader";
import { FollowupList } from "./FollowupList";

export default async function TodayPage() {
  const { t, lang } = await getT();
  const [{ business }, items, origin] = await Promise.all([requireBusiness(), listFollowups(), siteOrigin()]);
  return (
    <main className="pb-6">
      <PageHeader title={t.todayTitle} backHref="/home" backLabel={t.back} />
      <p className="-mt-2 px-4 pb-3 text-sm text-muted">{t.todaySub}</p>
      <div className="px-4">
        {items.length > 0 ? (
          <FollowupList items={items} business={business} origin={origin} t={t} lang={lang} />
        ) : (
          <div className="card text-center text-sm text-muted">✅ {t.todayEmpty}</div>
        )}
      </div>
    </main>
  );
}

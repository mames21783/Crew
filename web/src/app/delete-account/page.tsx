import { getT } from "@/lib/i18n";
import { getMembership, getViewer } from "@/lib/data";
import { PageHeader } from "@/components/PageHeader";
import { DeleteForm } from "./DeleteForm";

/** "Delete my account", for owners, office helpers and crew alike. */
export default async function DeleteAccountPage() {
  await getViewer();
  const membership = await getMembership().catch(() => null);
  const { t } = await getT();
  const crew = membership?.role === "crew_lead" || membership?.role === "worker";
  return (
    <main className="mx-auto min-h-dvh max-w-md bg-page pb-8">
      <PageHeader title={t.deleteTitle} backHref={crew ? "/dia" : "/settings?open=account"} backLabel={t.back} />
      <div className="space-y-3 px-4">
        <p className="rounded-2xl bg-red-50 p-3.5 text-sm font-medium text-red-800">{t.deleteWhat}</p>
        <p className="text-sm text-gray-700">{t.deleteWhen}</p>
        {!crew && <p className="text-sm text-gray-700">{t.deleteFirst}</p>}
        <DeleteForm words={{ type: t.deleteType, why: t.deleteWhy, button: t.deleteButton, wrong: t.deleteWrong, tryAgain: t.errorGeneric }} />
      </div>
    </main>
  );
}

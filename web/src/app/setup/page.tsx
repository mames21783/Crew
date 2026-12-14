import { brand } from "@/config/brand";
import { getT } from "@/lib/i18n";

export default async function SetupPage() {
  const { t } = await getT();
  return (
    <main className="mx-auto max-w-md px-5 py-16">
      <h1 className="text-2xl font-bold text-brand">{brand.name}</h1>
      <div className="card mt-6">
        <h2 className="text-lg font-semibold">{t.setupTitle}</h2>
        <p className="mt-2 text-gray-600">{t.setupBody}</p>
      </div>
    </main>
  );
}

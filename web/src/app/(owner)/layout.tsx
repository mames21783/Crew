import { requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { AppTopBar } from "@/components/AppTopBar";
import { TabBar } from "@/components/TabBar";

export default async function OwnerLayout({ children }: LayoutProps<"/">) {
  await requireBusiness();
  const { t, lang } = await getT();
  return (
    <div className="mx-auto min-h-dvh max-w-md bg-page pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
      <AppTopBar t={t} lang={lang} />
      {children}
      <TabBar t={t} />
    </div>
  );
}

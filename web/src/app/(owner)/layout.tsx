import { requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { TabBar } from "@/components/TabBar";

export default async function OwnerLayout({ children }: LayoutProps<"/">) {
  await requireBusiness();
  const { t } = await getT();
  return (
    <div className="mx-auto min-h-dvh max-w-md pb-[calc(5rem+env(safe-area-inset-bottom))]">
      {children}
      <TabBar t={t} />
    </div>
  );
}

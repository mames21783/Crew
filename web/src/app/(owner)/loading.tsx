import { getT } from "@/lib/i18n";

/**
 * Shown right away while a screen's data loads, between the green top bar
 * and the bottom tabs (which are already on screen), so opening the app or
 * switching tabs never shows a blank page.
 */
export default async function OwnerLoading() {
  const { t } = await getT();
  const block = "animate-pulse rounded-2xl bg-line/70";
  return (
    <main className="px-4 pt-4" aria-busy="true">
      <p className="sr-only" role="status">{t.appLoading}</p>
      <div aria-hidden="true">
        <div className={`${block} h-3.5 w-40 rounded-md`} />
        <div className={`${block} mt-2 h-7 w-52 rounded-lg`} />
        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <div className={`${block} h-[62px]`} />
          <div className={`${block} h-[62px]`} />
        </div>
        <div className={`${block} mt-3.5 h-20`} />
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          <div className={`${block} h-[68px]`} />
          <div className={`${block} h-[68px]`} />
        </div>
        <div className={`${block} mt-5 h-16`} />
        <div className={`${block} mt-2.5 h-16`} />
      </div>
    </main>
  );
}

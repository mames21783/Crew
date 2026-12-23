import Link from "next/link";
import { getT } from "@/lib/i18n";
import { LESSONS, LESSON_KEYS } from "@/config/lessons";
import { PageHeader } from "@/components/PageHeader";
import { ChevronRightIcon } from "@/components/Icons";

/** Short picture lessons, one thing at a time. Also opened from Help. */
export default async function LearnPage() {
  const { t, lang } = await getT();
  const rows = [
    ...LESSON_KEYS.map((key) => ({ href: `/learn/${key}`, icon: LESSONS[key].icon as string, title: LESSONS[key].title[lang] as string })),
    { href: "/learn/install", icon: "📱", title: t.installTitle },
  ];
  return (
    <main className="pb-6">
      <PageHeader title={t.learnTitle} backHref="/home" backLabel={t.back} />
      <ul className="space-y-2.5 px-4" data-testid="lessons">
        {rows.map((r) => (
          <li key={r.href}>
            <Link href={r.href} className="card flex items-center gap-3.5 py-4 active:bg-gray-50">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-light text-2xl" aria-hidden="true">{r.icon}</span>
              <span className="flex-1 text-[17px] leading-snug font-bold">{r.title}</span>
              <ChevronRightIcon className="h-5 w-5 text-gray-400" />
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}

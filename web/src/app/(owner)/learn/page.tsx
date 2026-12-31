import Link from "next/link";
import { getT } from "@/lib/i18n";
import { LESSONS, LESSON_KEYS } from "@/config/lessons";
import { PageHeader } from "@/components/PageHeader";
import { Chapters } from "@/components/Chapters";
import { getTutorial } from "@/lib/tutorial-server";
import { showTutorial } from "./actions";
import { TutorialEnd } from "./TutorialEnd";
import { voiceConfigured } from "@/lib/voice";
import { ChevronRightIcon } from "@/components/Icons";

/** The hands-on tutorial and the short picture lessons. Also opened from Help. */
export default async function LearnPage({ searchParams }: PageProps<"/learn">) {
  const { t, lang } = await getT();
  const [tutorial, query] = await Promise.all([getTutorial(), searchParams]);
  const rows = [
    ...LESSON_KEYS.map((key) => ({ href: `/learn/${key}`, icon: LESSONS[key].icon as string, title: LESSONS[key].title[lang] as string })),
    { href: "/learn/install", icon: "📱", title: t.installTitle },
  ];
  return (
    <main className="pb-6">
      <PageHeader title={t.learnTitle} backHref="/home" backLabel={t.back} />
      {query.fin === "1" && tutorial && <TutorialEnd t={t} lang={lang} serverVoice={voiceConfigured} left={tutorial.chapters.some((c) => c.state !== "done")} />}
      {tutorial && (
        <section className="mb-6 px-4" data-testid="tutorial">
          <h2 className="text-[17px] font-bold">{t.tutTitle}</h2>
          <p className="mb-2.5 text-sm text-muted">{t.tutListSub}</p>
          <Chapters t={t} tutorial={tutorial} />
          {tutorial.hidden && (
            <form action={showTutorial}>
              <input type="hidden" name="show" value="1" />
              <button className="btn-secondary mt-3">{t.tutShow}</button>
            </form>
          )}
        </section>
      )}
      {tutorial && <h2 className="mb-2.5 px-4 text-[17px] font-bold">{t.tutPictures}</h2>}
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

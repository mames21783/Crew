import Link from "next/link";
import { getT } from "@/lib/i18n";
import { LESSONS, LESSON_GROUPS } from "@/config/lessons";
import { PageHeader } from "@/components/PageHeader";
import { Fold } from "@/components/Fold";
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
      <div className="space-y-2.5" data-testid="lessons">
        {LESSON_GROUPS.map((g) => (
          <Fold key={g.title.en} icon={LESSONS[g.keys[0]].icon} title={g.title[lang]} sub={g.keys.map((key) => LESSONS[key].title[lang]).join(" · ")} className="mx-4">
            <ul className="mt-2 space-y-2">
              {g.keys.map((key) => (
                <li key={key}>
                  <Link href={`/learn/${key}`} className="card flex items-center gap-3 py-3 active:bg-gray-50">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-light text-xl" aria-hidden="true">{LESSONS[key].icon}</span>
                    <span className="flex-1 leading-snug font-bold">{LESSONS[key].title[lang]}</span>
                    <ChevronRightIcon className="h-5 w-5 text-gray-400" />
                  </Link>
                </li>
              ))}
            </ul>
          </Fold>
        ))}
        <Link href="/learn/install" className="card mx-4 flex min-h-14 items-center gap-3 py-3 active:bg-gray-50">
          <span className="text-xl" aria-hidden="true">📱</span>
          <span className="flex-1 font-semibold">{t.installTitle}</span>
          <ChevronRightIcon className="h-5 w-5 text-gray-400" />
        </Link>
      </div>
    </main>
  );
}

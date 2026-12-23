import { notFound } from "next/navigation";
import { getT } from "@/lib/i18n";
import { lessonText } from "@/lib/lessons";
import { voiceConfigured } from "@/lib/voice";
import { LESSONS, isLesson } from "@/config/lessons";
import { PageHeader } from "@/components/PageHeader";
import { InstallLesson } from "./InstallLesson";
import { LessonPlayer } from "./LessonPlayer";

export default async function LessonPage({ params }: PageProps<"/learn/[lesson]">) {
  const { lesson: key } = await params;
  const { t, lang } = await getT();
  if (key === "install") {
    return (
      <main className="px-4 pb-6">
        <div className="-mx-4"><PageHeader title={t.installTitle} backHref="/learn" backLabel={t.back} /></div>
        <InstallLesson t={t} lang={lang} />
      </main>
    );
  }
  if (!isLesson(key)) notFound();
  const lesson = LESSONS[key];
  const steps = lesson.steps.map((s) => ({ pic: `/guide/${s.pic}-${lang}.webp`, text: lessonText(s.text[lang], t) }));
  return (
    <main className="pb-6">
      <PageHeader title={lesson.title[lang]} backHref="/learn" backLabel={t.back} />
      <LessonPlayer key={`${key}-${lang}`} t={t} lang={lang} serverVoice={voiceConfigured} steps={steps} go={lesson.go} />
    </main>
  );
}

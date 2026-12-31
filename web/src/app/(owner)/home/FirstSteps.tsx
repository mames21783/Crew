import type { Dict } from "@/lib/dictionary";
import type { Tutorial } from "@/lib/tutorial";
import { Chapters } from "@/components/Chapters";
import { showTutorial } from "../learn/actions";
import { InstallStep } from "./InstallStep";

/** The tutorial on Home, until it's done or the owner hides it. */
export function FirstSteps({ t, tutorial, agreement }: { t: Dict; tutorial: Tutorial; agreement?: "sign" | "signed" }) {
  const finished = tutorial.chapters.filter((c) => c.state === "done").length;
  return (
    <section className="mt-3.5" data-testid="first-steps">
      <h2 className="flex items-baseline gap-2 text-[17px] font-bold"><span className="flex-1">🎓 {t.tutTitle}</span>
        <span className="text-sm font-semibold text-muted">{t.tutCount.replace("{n}", String(finished)).replace("{of}", String(tutorial.chapters.length))}</span></h2>
      <p className="mb-2.5 text-sm text-muted">{t.firstSub}</p>
      <InstallStep title={t.installTitle} />
      <Chapters t={t} tutorial={tutorial} agreement={agreement} />
      <form action={showTutorial}>
        <button data-testid="tutorial-hide" className="mt-1 min-h-11 w-full text-sm font-semibold text-muted active:underline">{t.tutHide}</button>
      </form>
    </section>
  );
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { afterChapter, saveTutorial } from "@/lib/tutorial-server";
import { isChapter } from "@/lib/tutorial";

/** "Skip" in a chapter: on to the next one. It stays in the list, to do later. */
export async function skipChapter(form: FormData) {
  const chapter = form.get("chapter");
  if (!isChapter(chapter)) redirect("/learn");
  await saveTutorial((s) => ({ ...s, skipped: [...new Set([...(s.skipped ?? []), chapter])] }));
  revalidatePath("/home");
  redirect(await afterChapter(chapter));
}

/** Takes the tutorial off Home, or puts it back. It is always in Help. */
export async function showTutorial(form: FormData) {
  const hidden = form.get("show") !== "1";
  // Putting it back brings the skipped chapters back too, or there might be nothing to show.
  await saveTutorial((s) => ({ ...s, hidden, ...(hidden ? {} : { skipped: [] }) }));
  revalidatePath("/home");
  redirect("/home");
}

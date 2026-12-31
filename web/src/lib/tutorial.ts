import { guided } from "./guide.ts";

// The tutorial: six short chapters on the real screens. They check themselves off from the owner's
// own data, can be done in any order, skipped, and done again.

export const CHAPTERS = ["business", "customer", "estimate", "paid", "crew", "schedule"] as const;
export type Chapter = (typeof CHAPTERS)[number];
export const isChapter = (v: unknown): v is Chapter => (CHAPTERS as readonly unknown[]).includes(v);

/** What the app can't tell from the owner's data (business_prefs.tutorial, 0067). */
export type TutorialSaved = { done?: Chapter[]; skipped?: Chapter[]; hidden?: boolean };

export type TutorialFacts = {
  customers: number;
  /** The newest estimate. */
  estimate: { id: string; status: string; total_cents: number } | null;
  /** Its newest invoice that isn't void. */
  invoice: { id: string; status: string } | null;
  /** Some invoice was paid. */
  paid: boolean;
  /** Some customer answered an estimate. */
  answered: boolean;
  crew: number;
  jobs: number;
};

export type ChapterState = { key: Chapter; state: "done" | "skipped" | "todo"; href: string };
export type Tutorial = { chapters: ChapterState[]; hidden: boolean };

/** Where a chapter starts, or goes on from where the owner left it. */
export function chapterHref(key: Chapter, f: TutorialFacts): string {
  const open = f.estimate && ["draft", "sent"].includes(f.estimate.status) ? f.estimate : null;
  const accepted = f.estimate?.status === "accepted" ? f.estimate : null;
  switch (key) {
    case "business": return guided("/settings?open=business");
    case "customer": return guided("/customers/new");
    case "crew": return guided("/team");
    case "estimate": return !f.customers ? guided("/customers/new") : guided(open ? `/estimates/${open.id}` : "/estimates/new");
    case "paid":
      if (accepted) return guided(f.invoice ? `/invoices/${f.invoice.id}` : `/estimates/${accepted.id}`);
      return chapterHref("estimate", f);
    case "schedule":
      // A job from an estimate waits for its payment; any other job can go on the schedule.
      return guided(accepted && f.invoice?.status === "paid" && !f.jobs ? `/schedule/new?estimate=${accepted.id}` : "/schedule/new");
  }
}

export function tutorial(f: TutorialFacts, saved: TutorialSaved): Tutorial {
  const done: Record<Chapter, boolean> = {
    business: Boolean(saved.done?.includes("business")),
    customer: f.customers > 0,
    estimate: f.answered,
    paid: f.paid,
    crew: f.crew > 0,
    schedule: f.jobs > 0,
  };
  return {
    hidden: Boolean(saved.hidden),
    chapters: CHAPTERS.map((key) => ({ key, state: done[key] ? "done" : saved.skipped?.includes(key) ? "skipped" : "todo", href: chapterHref(key, f) })),
  };
}

/** The next chapter to do: the first one left after `after`, else the first one left at all. */
export function nextChapter(t: Tutorial, after?: Chapter): ChapterState | null {
  // Skipping must lead somewhere else: without an estimate, "Get paid" would open the same screen again.
  const here = t.chapters.find((c) => c.key === after)?.href;
  const left = t.chapters.filter((c) => c.state === "todo" && c.key !== after && c.href !== here);
  const from = after ? CHAPTERS.indexOf(after) : -1;
  return left.find((c) => CHAPTERS.indexOf(c.key) > from) ?? left[0] ?? null;
}

/** On Home until every chapter is done or skipped, or the owner hides it. */
export const onHome = (t: Tutorial) => !t.hidden && t.chapters.some((c) => c.state === "todo");

/** The end: what else is good to know, and the way Home. */
export const TUTORIAL_END = "/learn?fin=1";

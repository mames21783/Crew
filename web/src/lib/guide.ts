// The hands-on first steps: which one thing to point at, from what is on the screen right now.
// The screen itself is the truth (no second copy of the form's state), so it can't get ahead of the owner.

import type { Chapter } from "./tutorial.ts";

export type GuideKind = "business" | "customer" | "estimate" | "send" | "bill" | "invoice" | "pay" | "crew" | "job";

/** The chapter each screen belongs to. */
export const CHAPTER_OF: Record<GuideKind, Chapter> = {
  business: "business", customer: "customer", estimate: "estimate", send: "estimate", bill: "paid", invoice: "paid", pay: "paid", crew: "crew", job: "schedule",
};

export type GuidePhase =
  | "customerTalk" | "customerType" | "customerSave"
  | "pickCustomer" | "jobTalk" | "jobType" | "build" | "question" | "price" | "estimateSave"
  | "send"
  | "business" | "bill" | "invoiceSee" | "pay" | "crewName" | "crewAdd" | "jobTitle" | "jobDay" | "jobSave"
  | "listening" | "wait";

export type GuideScreen = {
  /** This device can listen (some browsers can't). */
  canTalk: boolean;
  /** The Talk button is on the screen. It comes a moment after the page, later on a slow phone. */
  talkShown: boolean;
  listening: boolean;
  /** Writing down what was said, building or saving. */
  busy: boolean;
  name: boolean;
  customer: boolean;
  job: boolean;
  question: boolean;
  lines: boolean;
  /** A line on the estimate has no price yet. */
  noPrice: boolean;
  /** Adding someone to the crew: their name is written. */
  crewName: boolean;
  /** A job for the schedule: what it is, and the day. */
  jobTitle: boolean;
  jobDay: boolean;
};

/** Null while the screen is still loading: nothing to point at yet. */
export function guidePhase(kind: GuideKind, s: GuideScreen): GuidePhase | null {
  switch (kind) {
    case "send": case "business": case "bill": case "pay": return kind;
    case "invoice": return "invoiceSee";
    case "crew": return s.busy ? "wait" : s.crewName ? "crewAdd" : "crewName";
    case "job": return s.busy ? "wait" : !s.jobTitle ? "jobTitle" : !s.jobDay ? "jobDay" : "jobSave";
  }
  if (s.canTalk && !s.talkShown) return null;
  if (s.listening) return "listening";
  if (s.busy) return "wait";
  if (kind === "customer") return s.name ? "customerSave" : s.canTalk ? "customerTalk" : "customerType";
  if (!s.customer) return "pickCustomer";
  if (s.question) return "question";
  if (s.lines) return s.noPrice ? "price" : "estimateSave";
  if (s.job) return "build";
  return s.canTalk ? "jobTalk" : "jobType";
}

/** The address that opens a real screen with the pointers on. */
export const guided = (path: string) => `${path}${path.includes("?") ? "&" : "?"}guia=1`;

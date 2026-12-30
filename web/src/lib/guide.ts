// The hands-on first steps: which one thing to point at, from what is on the screen right now.
// The screen itself is the truth (no second copy of the form's state), so it can't get ahead of the owner.

export type GuideKind = "customer" | "estimate" | "send";

export type GuidePhase =
  | "customerTalk" | "customerType" | "customerSave"
  | "pickCustomer" | "jobTalk" | "jobType" | "build" | "question" | "price" | "estimateSave"
  | "send"
  | "listening" | "wait";

export type GuideScreen = {
  /** The app has a Talk button (some browsers can't listen). */
  canTalk: boolean;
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
};

export function guidePhase(kind: GuideKind, s: GuideScreen): GuidePhase {
  if (kind === "send") return "send";
  if (s.listening) return "listening";
  if (s.busy) return "wait";
  if (kind === "customer") return s.name ? "customerSave" : s.canTalk ? "customerTalk" : "customerType";
  if (!s.customer) return "pickCustomer";
  if (s.question) return "question";
  if (s.lines) return s.noPrice ? "price" : "estimateSave";
  if (s.job) return "build";
  return s.canTalk ? "jobTalk" : "jobType";
}

export const GUIDE_STEPS = 6;
const STEP: Partial<Record<GuidePhase, number>> = {
  customerTalk: 1, customerType: 1, customerSave: 2,
  pickCustomer: 3, jobTalk: 3, jobType: 3, build: 4, question: 4, price: 5, estimateSave: 5, send: 6,
};
/** The step's number. Listening and waiting belong to the step the owner was on. */
export const guideStep = (phase: GuidePhase, before: number): number => STEP[phase] ?? before;

/** The address that opens a real screen with the pointers on. */
export const guided = (path: string) => `${path}${path.includes("?") ? "&" : "?"}guia=1`;

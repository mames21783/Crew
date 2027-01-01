// How long each step of a translated call takes. Only milliseconds, never words.
//   heard:      from the end of someone's speech until Twilio sends us their words
//   translated: from their words until the first translated sentence is ready
//   spoken:     from that sentence until the other side starts hearing it

export type Step = "heard" | "translated" | "spoken";
/** How many times, total milliseconds, and the slowest one. */
export type CallTiming = Partial<Record<Step, [count: number, total: number, max: number]>>;

/** Adds one measurement. Nonsense (negative, or over a minute) is left out. */
export function addTiming(timing: CallTiming, step: Step, ms: number): boolean {
  if (!Number.isFinite(ms) || ms < 0 || ms > 60_000) return false;
  const [n, total, max] = timing[step] ?? [0, 0, 0];
  timing[step] = [n + 1, total + Math.round(ms), Math.max(max, Math.round(ms))];
  return true;
}

/** "0.8 s (slowest 1.9 s)", or a dash when it wasn't measured. */
export function timingText(timing: CallTiming | null | undefined, step: Step): string {
  const t = timing?.[step];
  if (!Array.isArray(t) || !t[0]) return "–";
  return `${(t[1] / t[0] / 1000).toFixed(1)} s (slowest ${(t[2] / 1000).toFixed(1)} s)`;
}

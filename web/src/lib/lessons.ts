// Words for the picture lessons, ready to show or say.

/** Puts the real button names in: "Tap {save}" becomes "Tap “Save”". */
export function lessonText(text: string, words: Record<string, unknown>): string {
  return text.replace(/\{(\w+)\}/g, (_, name: string) => {
    const word = words[name];
    if (typeof word !== "string") throw new Error(`lesson: no dictionary text called ${name}`);
    // Buttons like "🎤 Talk" are named without their picture.
    return `“${word.replace(/[\p{Extended_Pictographic}\u{FE0F}]/gu, "").trim()}”`;
  });
}

export type FirstStep = "agreement" | "customer" | "estimate" | "send";

/**
 * A new owner's first steps, from what they already have. Null once they have added a customer, made
 * an estimate and sent one: Home goes back to normal (the agreement has its own card there).
 */
export function firstSteps(has: { agreement: "sign" | "signed" | "none"; customer: boolean; estimate: boolean; sent: boolean }): { key: FirstStep; done: boolean }[] | null {
  if (has.customer && has.estimate && has.sent) return null;
  return [
    ...(has.agreement === "none" ? [] : [{ key: "agreement" as const, done: has.agreement === "signed" }]),
    { key: "customer", done: has.customer },
    { key: "estimate", done: has.estimate },
    { key: "send", done: has.sent },
  ];
}

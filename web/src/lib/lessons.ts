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

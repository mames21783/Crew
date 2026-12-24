// Lupe's answers with something to do come as numbered steps, one per line ("1. Tap Settings.").
// No server or browser code here, so the screens, the messages and the tests can share it.

const MARK = /^\s*(?:\d{1,2}\s*[.)]|[-•])\s+/;

/** The steps of an answer without their numbers, or none when it is plain text. */
export function stepsOf(text: string): string[] {
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  return lines.length > 1 && lines.every((l) => MARK.test(l)) ? lines.map((l) => l.replace(MARK, "")) : [];
}

/**
 * Puts an answer in that shape however the list was written: bullets become numbers, a
 * line without one joins the step before it (or the first), and a list of one is plain text.
 */
export function tidySteps(text: string): string {
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  if (!lines.some((l) => MARK.test(l))) return text.trim();
  const steps: string[] = [];
  let intro = "";
  for (const line of lines) {
    if (MARK.test(line)) steps.push(line.replace(MARK, ""));
    else if (steps.length) steps[steps.length - 1] += ` ${line}`;
    else intro += `${line} `;
  }
  steps[0] = intro + steps[0];
  // Each step ends like a sentence, so it is read out loud with a pause.
  const ended = steps.map((s) => (/[.!?:…]["”»)]*$/.test(s) ? s : `${s}.`));
  return ended.length === 1 ? ended[0] : ended.map((s, i) => `${i + 1}. ${s}`).join("\n");
}

/** The answer as it is said: "Step 1: tap Settings." */
export function spokenSteps(text: string, lang: "es" | "en"): string {
  const steps = stepsOf(text);
  return steps.length ? steps.map((s, i) => `${lang === "es" ? "Paso" : "Step"} ${i + 1}: ${s}`).join("\n") : text;
}

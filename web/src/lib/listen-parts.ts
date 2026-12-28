// How a page's sentences are cut up to be read by the natural voice: a short first piece,
// so it starts quickly, then longer ones, because whole paragraphs sound more natural.
// Kept free of server code so it can be unit tested.

const FIRST_CHARS = 120;
const NEXT_CHARS = 600;

/** Every sentence, in order, joined into pieces. A sentence longer than a piece is cut between words. */
export function listenParts(sentences: string[]): string[] {
  const parts: string[] = [];
  let now = "";
  const flush = () => {
    if (now) parts.push(now);
    now = "";
  };
  for (const sentence of sentences) {
    let left = sentence.trim();
    while (left.length > NEXT_CHARS) {
      flush();
      const space = left.lastIndexOf(" ", NEXT_CHARS);
      const at = space > 0 ? space : NEXT_CHARS;
      parts.push(left.slice(0, at).trim());
      left = left.slice(at).trim();
    }
    if (!left) continue;
    const max = parts.length ? NEXT_CHARS : FIRST_CHARS;
    if (now && now.length + 1 + left.length > max) flush();
    now = now ? `${now} ${left}` : left;
  }
  flush();
  return parts;
}

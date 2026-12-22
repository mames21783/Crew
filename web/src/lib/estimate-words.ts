// The title and the note on an estimate must make sense next to its prices.
// The AI writes them before the owner has filled in the lines, so when it's given few details it
// can come back with "New estimate" or "We'll send you a detailed estimate soon".
// Kept free of server code so it can be unit tested.

/** Fits any estimate, and still reads right on the invoice, which copies the estimate's note. */
export const STANDARD_NOTE = {
  es: "Gracias por la oportunidad de trabajar en su proyecto. Si tiene alguna pregunta, con gusto le ayudamos.",
  en: "Thank you for the opportunity to work on your project. Please let us know if you have any questions.",
} as const;

const PROMISES = [
  /(?:\bwill|['’]ll|\bgoing to|\bcan)\s+(?:\w+\s+){0,2}(?:send|provide|prepare|share|email|get|give|have|put together|follow up)\s+(?:\w+\s+){0,2}(?:an?|the|your)\s+(?:\w+\s+){0,3}(?:estimate|quote|proposal)\b/i,
  /(?:enviaremos|mandaremos|prepararemos|daremos|haremos|compartiremos|entregaremos|tendremos|(?:vamos a|podemos|podremos)\s+(?:enviar|mandar|preparar|dar|hacer|compartir|entregar)(?:le|te|les)?)\s+(?:\S+\s+){0,3}(?:una?|el|la|su|tu)\s+(?:\S+\s+){0,3}(?:estimado|presupuesto|cotizaci[oó]n|propuesta)/i,
];

/** True for a note that says the estimate comes later. */
export const promisesEstimateLater = (note: string) => PROMISES.some((p) => p.test(note));

const DOC = "estimate|quote|proposal|project|job|estimado|presupuesto|cotizaci[oó]n|propuesta|proyecto|trabajo";
const EMPTY_TITLE = new RegExp(`^(?:(?:new|your|the|job|project|nuevo|nueva|su|tu|el|la)\\s+)*(?:${DOC})(?:\\s+(?:nuevo|nueva|pendiente|pending|de trabajo|del trabajo|de proyecto))?[.!]?$`, "i");

/** True for a title that says nothing about the work, like "New estimate". */
export const emptyTitle = (title: string) => EMPTY_TITLE.test(title.trim());

type Line = { kind: string; description: string; description_customer: string; quantity: number | null; unit_price_cents: number | null };

const withoutUnit = (text: string) => text.replace(/\s*\((?:por|per)\s[^()]*\)\s*$/i, "").trim().slice(0, 160);

/** A title taken from the work itself: the biggest labor line, or the biggest line when there's no labor. */
export function titleFromLines(items: Line[]): { owner: string; customer: string } {
  const cost = (i: Line) => (i.quantity ?? 0) * (i.unit_price_cents ?? 0);
  const labor = items.filter((i) => i.kind === "labor");
  const [main] = [...(labor.length ? labor : items)].sort((a, b) => cost(b) - cost(a));
  if (!main) return { owner: "", customer: "" };
  return { owner: withoutUnit(main.description), customer: withoutUnit(main.description_customer || main.description) };
}

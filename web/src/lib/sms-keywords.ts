// STOP / START words in a customer's text. Pure, so it can be tested.

/** The words that stop or restart texts, as carriers and Twilio read them. */
const STOP_WORDS = new Set(["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT", "OPTOUT", "REVOKE", "PARAR", "ALTO"]);
const START_WORDS = new Set(["START", "UNSTOP", "YES"]);

/** "stop", "start" or null for a customer's text. Only the whole message counts ("stop" alone, not "stop by tomorrow"). */
export function keywordOf(body: string): "stop" | "start" | null {
  const word = body.trim().replace(/^[¡¿\s]+/, "").replace(/[.!?\s]+$/, "").toUpperCase();
  if (STOP_WORDS.has(word)) return "stop";
  if (START_WORDS.has(word)) return "start";
  return null;
}

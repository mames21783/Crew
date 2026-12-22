// The hidden safety ceiling. Real owners never come near it: it is about 20 times
// what the heaviest owner spends in a day. It only stops a bot or a stolen login
// from running up Cuadrix's AI, voice and WhatsApp bills, or from spamming people
// from the Cuadrix WhatsApp number. Owners are never shown a limit or an upgrade
// message; the founder sees a note in HQ on that owner's page.

/** Most a business can cost Cuadrix (AI + voice + WhatsApp) in any 24 hours: $25. */
export const DAILY_SPEND_CEILING_MICROS = 25_000_000;

/** Most new people a business can start a WhatsApp chat with in any 24 hours. */
export const NEW_CHATS_PER_DAY = 50;

/** The note HQ shows when a business hits the ceiling. */
export const CEILING_NOTE_PREFIX = "⚠️ Safety ceiling";
/** The note left when the founder taps "Unpause": the ceiling stays off for that business for 24 hours. */
export const LIFTED_NOTE_PREFIX = "✅ Safety ceiling lifted";

type Note = { body: string; created_at: string };

/**
 * Where a business stands, from its founder notes of the last 24 hours:
 * "paused" (hit the ceiling, not unpaused since), "lifted" (the founder unpaused it) or "ok".
 */
export function ceilingState(notes: Note[]): "paused" | "lifted" | "ok" {
  const newest = (prefix: string) => notes.filter((n) => n.body.startsWith(prefix)).map((n) => Date.parse(n.created_at)).reduce((a, b) => Math.max(a, b), 0);
  const hit = newest(CEILING_NOTE_PREFIX);
  const lifted = newest(LIFTED_NOTE_PREFIX);
  if (lifted) return "lifted";
  return hit ? "paused" : "ok";
}

/** True when these costs (in millionths of a dollar) reach the daily ceiling. */
export function overSpendCeiling(costs: Array<number | string | null | undefined>, ceiling = DAILY_SPEND_CEILING_MICROS): boolean {
  let total = 0;
  for (const c of costs) total += Math.max(0, Number(c) || 0);
  return total >= ceiling;
}

/** True when starting one more new chat would pass the day's limit. */
export function tooManyNewChats(newChatsToday: number, limit = NEW_CHATS_PER_DAY): boolean {
  return newChatsToday >= limit;
}

// Referral reward rules (approved by Michael, Dec 20 2026). Pure, so they can be tested.

/** A referral counts once the friend has paid this many months. */
export const REFERRAL_PAID_MONTHS = 3;

/** Months of credit for this many counted referrals, up to 5. */
export function tierMonths(counted: number): number {
  if (counted >= 5) return 12;
  if (counted >= 3) return 6;
  if (counted >= 1) return 3;
  return 0;
}

/**
 * Total credit an owner has earned, in cents.
 * `prices` = the monthly plan price of each counted referral, oldest first.
 * The first 5 earn tier months at their average price; each one after 5
 * earns 2 months of its own plan.
 */
export function totalCreditCents(prices: number[]): number {
  const first = prices.slice(0, 5);
  if (first.length === 0) return 0;
  const average = first.reduce((sum, p) => sum + p, 0) / first.length;
  const base = Math.round(tierMonths(first.length) * average);
  const extra = prices.slice(5).reduce((sum, p) => sum + 2 * p, 0);
  return base + extra;
}

/** What the next reward is: how many more referrals, and the months it brings in total. */
export function nextReward(counted: number): { more: number; months: number } {
  if (counted < 1) return { more: 1 - counted, months: 3 };
  if (counted < 3) return { more: 3 - counted, months: 6 };
  if (counted < 5) return { more: 5 - counted, months: 12 };
  return { more: 1, months: 2 };
}

/** The last 10 digits of a phone number, for matching. */
export function phoneDigits(phone: string | null | undefined): string {
  return String(phone ?? "").replace(/\D/g, "").slice(-10);
}

/** A share code: 8 letters and digits, no look-alikes (0/O, 1/I). */
export function makeCode(random: () => number = Math.random): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 8; i++) code += chars[Math.floor(random() * chars.length)];
  return code;
}

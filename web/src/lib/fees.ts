// What it costs the owner to get paid online. Shown to the owner before the
// customer pays, so there are never surprises. Stripe's fee is passed through
// at cost (Stripe charges the owner's own account directly); Cuadrix adds a
// small fee on card payments only.
//
// Stripe US list prices, Dec 2026: cards 2.9% + 30¢; bank (ACH) 0.8%, max $5.

/** Cuadrix's fee on card payments, in percent. */
export const CUADRIX_CARD_FEE_PERCENT = 0.5;
/** Cuadrix's fee on bank (ACH) payments, in percent. */
export const CUADRIX_BANK_FEE_PERCENT = 0;

/** Stripe won't take a card payment under 50¢. */
export const MIN_ONLINE_PAYMENT_CENTS = 50;

export type PayMethod = "card" | "bank";

export type FeeBreakdown = {
  /** What the customer pays (the invoice total). */
  total: number;
  /** Stripe's processing fee (an estimate: international cards cost more). */
  stripe: number;
  /** Cuadrix's fee. */
  cuadrix: number;
  /** What lands in the owner's bank account. */
  net: number;
};

/** Cuadrix's fee for a payment, in cents. This is the application fee sent to Stripe. */
export function cuadrixFee(totalCents: number, method: PayMethod): number {
  const percent = method === "card" ? CUADRIX_CARD_FEE_PERCENT : CUADRIX_BANK_FEE_PERCENT;
  return Math.round((totalCents * percent) / 100);
}

/** Stripe's standard US fee for a payment, in cents. */
export function stripeFee(totalCents: number, method: PayMethod): number {
  if (totalCents <= 0) return 0;
  if (method === "card") return Math.round(totalCents * 0.029) + 30;
  return Math.min(500, Math.round(totalCents * 0.008));
}

export function feeBreakdown(totalCents: number, method: PayMethod): FeeBreakdown {
  const stripe = stripeFee(totalCents, method);
  const cuadrix = cuadrixFee(totalCents, method);
  return { total: totalCents, stripe, cuadrix, net: totalCents - stripe - cuadrix };
}

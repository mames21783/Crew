// Who can have the app on a team, by plan. Pure, so it can be tested.
// Workers on the roster without the app (name only) never count.

import { PLANS, isPaidPlan } from "../config/plans.ts";

/** Remembers an invite link while the crew member signs in. */
export const JOIN_COOKIE = "cx_join";

/** Most people allowed in the free pilot, owner included. */
export const PILOT_SEATS = 15;

/**
 * How many people (owner included) may have the app, and whether more can be
 * added for $5 each (Empresa). Plans that aren't paying yet use the pilot limit.
 */
export function seatLimit(plan: string | null | undefined, status: string | null | undefined): { seats: number; extraAllowed: boolean } {
  const paying = ["active", "trialing", "past_due", "comped"].includes(status ?? "");
  if (!paying || !isPaidPlan(plan)) return { seats: PILOT_SEATS, extraAllowed: false };
  return { seats: PLANS[plan].users, extraAllowed: plan === "empresa" };
}

/** True when one more person can get the app. `used` counts the owner and everyone invited or joined. */
export function canInvite(used: number, limit: { seats: number; extraAllowed: boolean }): boolean {
  return limit.extraAllowed || used < limit.seats;
}

/** A long random token for invite links (base64url, 32 characters). */
export function newInviteToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes).toString("base64url");
}

export function isInviteToken(value: string): boolean {
  return /^[A-Za-z0-9_-]{32}$/.test(value);
}

// "Call me back": the number and the time of day an owner asks for in Help.
import { formatPhone, normalizePhone } from "./phone.ts";

export const CALL_TIMES = ["any", "morning", "afternoon", "evening"] as const;
export type CallTime = (typeof CALL_TIMES)[number];

export type Callback = { phone: string; time: CallTime };

/** A number that can be called, and a time of day. Null when the number isn't one. */
export function readCallback(phone: unknown, time: unknown): Callback | null {
  const number = typeof phone === "string" && phone.length <= 40 ? normalizePhone(phone) : null;
  if (!number || number.length > 16) return null;
  return { phone: number, time: (CALL_TIMES as readonly unknown[]).includes(time) ? (time as CallTime) : "any" };
}

/** For Michael: "(914) 555-0142, in the morning (their time)". */
export function callbackText(phone: string, time: string): string {
  if (!phone) return "";
  return `${formatPhone(phone)}, ${time === "morning" || time === "afternoon" || time === "evening" ? `in the ${time} (their time)` : "any time"}`;
}

import { waPhone, type MessageStatus } from "./whatsapp-rules.ts";

// Did an estimate sent from the Cuadrix number really arrive? WhatsApp first says "accepted" and only
// later whether the phone got it, so "sent" alone never means it's there.

export type Delivery = {
  state: "waiting" | "arrived" | "failed";
  /** The number it went to. */
  phone: string;
  /** The customer's number was corrected after it was sent. */
  corrected: boolean;
  /** Just sent: the answer usually comes in seconds, so the screen keeps looking. */
  fresh: boolean;
};

const FRESH_MS = 3 * 60 * 1000;

export function deliveryOf(
  message: { status: MessageStatus; created_at: string } | null | undefined,
  sentTo: string,
  phoneNow: string | null | undefined,
  now = Date.now(),
): Delivery | null {
  if (!message || message.status === "demo" || message.status === "received") return null;
  const { status } = message;
  return {
    state: status === "failed" ? "failed" : status === "delivered" || status === "read" ? "arrived" : "waiting",
    phone: sentTo,
    corrected: waPhone(phoneNow) !== null && waPhone(phoneNow) !== sentTo,
    fresh: now - new Date(message.created_at).getTime() < FRESH_MS,
  };
}

import type Stripe from "stripe";
import { paymentsConfigured, stripe, webhookSecret } from "@/lib/stripe";
import { applyCheckoutFailed, applyCheckoutSession, refreshAccount } from "@/lib/payments";

/**
 * Stripe tells us here when a customer pays (or a bank payment clears or
 * bounces) and when an owner's account changes. Set up in Stripe as a
 * webhook for events on "Connected accounts".
 */
export async function POST(request: Request) {
  if (!paymentsConfigured || !webhookSecret) return new Response("Payments not set up", { status: 503 });

  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature", { status: 400 });
  const body = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(body, signature, webhookSecret);
  } catch {
    return new Response("Bad signature", { status: 400 });
  }

  const accountId = event.account;
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      if (accountId) await applyCheckoutSession(event.data.object, accountId);
      break;
    case "checkout.session.async_payment_failed":
      if (accountId) await applyCheckoutFailed(event.data.object, accountId);
      break;
    case "account.updated":
      // Read the account again with Accounts v2, the same way the Cobros screen does.
      await refreshAccount(event.data.object.id);
      break;
  }
  return Response.json({ received: true });
}

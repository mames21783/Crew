import type Stripe from "stripe";
import { billingWebhookSecret, paymentsConfigured, stripe } from "@/lib/stripe";
import { recordPlanPayment, syncSubscription } from "@/lib/billing";

/**
 * Stripe tells us here when an owner starts, changes, pays for or cancels
 * their Cuadrix plan. Set up in Stripe as a webhook for events on
 * "Your account" (not connected accounts).
 */
export async function POST(request: Request) {
  if (!paymentsConfigured || !billingWebhookSecret) return new Response("Billing not set up", { status: 503 });

  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature", { status: 400 });
  const body = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(body, signature, billingWebhookSecret);
  } catch {
    return new Response("Bad signature", { status: 400 });
  }
  // Owners' own payments come through the other webhook.
  if (event.account) return Response.json({ received: true });

  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
      await syncSubscription(event.data.object);
      break;
    case "invoice.paid":
      await recordPlanPayment(event.data.object);
      break;
  }
  return Response.json({ received: true });
}

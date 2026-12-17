// Demo mode: anyone can open /demo and get their own sample business in the real app.
// Demo logins use a made-up email domain, so nothing else in the database needs to change.
// In demo mode nothing is really sent (WhatsApp, text, email open a preview instead)
// and nothing is really charged (the customer's "Pay" button simulates a card payment).

export const DEMO_EMAIL_DOMAIN = "demo.cuadrix.app";
/** A demo business and its login are deleted after this many days. */
export const DEMO_DAYS = 30;
/** Most AI estimates plus voice recordings one demo business can make (they cost real money). */
export const DEMO_AI_LIMIT = 40;

export function isDemoEmail(email: string | null | undefined): boolean {
  return Boolean(email && email.toLowerCase().endsWith(`@${DEMO_EMAIL_DOMAIN}`));
}

/** Text typed into a demo link (business or owner name): short, plain, no angle brackets. */
export function cleanDemoText(value: string | null | undefined, max = 80): string {
  return (value ?? "").replace(/[<>\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
}

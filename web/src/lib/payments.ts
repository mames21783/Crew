import "server-only";
import type Stripe from "stripe";
import { adminClient } from "@/lib/supabase/admin";
import { stripe, stripeTestMode, webhookSecret } from "@/lib/stripe";
import { notifyBusiness } from "@/lib/push";
import { formatMoney } from "@/lib/money";

// Keeps our database in step with Stripe. Called from the webhook and when
// a customer or owner comes back from a Stripe page, so a payment shows up
// even if a webhook is late.

export type AccountStatus = { charges_enabled: boolean; bank_enabled: boolean; details_submitted: boolean };
/** What Stripe still needs from the owner, in Stripe's words (most urgent first). */
export type AccountTodo = string[];

/** What an Accounts v2 account can do, in the same terms as our table. */
function todoOf(account: Stripe.V2.Core.Account): AccountTodo {
  const rank = { past_due: 0, currently_due: 1, eventually_due: 2 } as Record<string, number>;
  return (account.requirements?.entries ?? [])
    .filter((e) => e.awaiting_action_from === "user")
    .sort((a, b) => (rank[a.minimum_deadline?.status] ?? 3) - (rank[b.minimum_deadline?.status] ?? 3))
    .map((e) => e.description)
    .filter((d, i, all) => d && all.indexOf(d) === i)
    .slice(0, 8);
}

function statusOf(account: Stripe.V2.Core.Account): AccountStatus {
  const caps = account.configuration?.merchant?.capabilities;
  const userTodo = (account.requirements?.entries ?? []).filter((e) => e.awaiting_action_from === "user");
  return {
    charges_enabled: caps?.card_payments?.status === "active",
    bank_enabled: caps?.ach_debit_payments?.status === "active",
    details_submitted: userTodo.length === 0,
  };
}

/** Look up the account again at Stripe, save it, and return what it can do. */
/** Same facts from the v1 Accounts API, which also reads accounts made with v2. */
function statusOfV1(account: Stripe.Account): AccountStatus & { todo: AccountTodo } {
  const due = [...(account.requirements?.past_due ?? []), ...(account.requirements?.currently_due ?? [])];
  return {
    charges_enabled: Boolean(account.charges_enabled),
    bank_enabled: account.capabilities?.us_bank_account_ach_payments === "active",
    details_submitted: due.length === 0,
    todo: [...new Set(due)].slice(0, 8),
  };
}

export type RefreshResult = ({ ok: true; todo: AccountTodo } & AccountStatus) | { ok: false; error: string };

/**
 * Look up the account again at Stripe, save it, and return what it can do.
 * Tries Accounts v2 first and falls back to v1; if both fail, says why.
 */
export async function refreshAccount(accountId: string): Promise<RefreshResult> {
  let result: AccountStatus & { todo: AccountTodo };
  try {
    const account = await stripe().v2.core.accounts.retrieve(accountId, {
      include: ["configuration.merchant", "requirements"],
    });
    result = { ...statusOf(account), todo: todoOf(account) };
  } catch (v2Error) {
    console.error("refreshAccount v2 failed, trying v1", v2Error);
    try {
      result = statusOfV1(await stripe().accounts.retrieve(accountId));
    } catch (error) {
      console.error("refreshAccount failed", error);
      const e = error as { code?: string; message?: string };
      return { ok: false, error: [e.code, e.message].filter(Boolean).join(": ").slice(0, 300) || "unknown" };
    }
  }
  const db = adminClient();
  if (db) {
    const { todo: _todo, ...status } = result;
    void _todo;
    const { error } = await db.from("business_payments").update(status).eq("stripe_account_id", accountId);
    if (error) console.error("refreshAccount save failed", error);
  }
  return { ok: true, ...result };
}

type InvoiceRow = { id: string; business_id: string; status: string; total_cents: number };

/** The invoice a Checkout payment is for, only if it really belongs to that Stripe account. */
async function invoiceFor(session: Stripe.Checkout.Session, accountId: string): Promise<InvoiceRow | null> {
  const db = adminClient();
  const invoiceId = session.metadata?.invoice_id;
  if (!db || !invoiceId) return null;
  const { data: invoice } = await db
    .from("invoices")
    .select("id, business_id, status, total_cents")
    .eq("id", invoiceId)
    .maybeSingle();
  if (!invoice) return null;
  const { data: setup } = await db
    .from("business_payments")
    .select("stripe_account_id")
    .eq("business_id", invoice.business_id)
    .maybeSingle();
  if (setup?.stripe_account_id !== accountId) {
    console.error("Checkout session account does not match invoice", { invoiceId, accountId });
    return null;
  }
  if (Number(session.amount_total) !== Number(invoice.total_cents)) {
    console.error("Checkout amount does not match invoice", { invoiceId });
    return null;
  }
  return { ...invoice, total_cents: Number(invoice.total_cents) };
}

/** Stripe's actual processing fee for a payment, if Stripe has it ready. */
async function actualStripeFee(paymentIntentId: string, accountId: string): Promise<number | null> {
  try {
    const pi = await stripe().paymentIntents.retrieve(
      paymentIntentId,
      { expand: ["latest_charge.balance_transaction"] },
      { stripeAccount: accountId },
    );
    const charge = pi.latest_charge as Stripe.Charge | null;
    const bt = charge?.balance_transaction as Stripe.BalanceTransaction | null;
    if (!bt || typeof bt === "string") return null;
    return bt.fee_details.filter((f) => f.type === "stripe_fee").reduce((sum, f) => sum + f.amount, 0);
  } catch (error) {
    console.error("actualStripeFee failed", error);
    return null;
  }
}

/**
 * Record a finished Checkout: card payments are paid right away; bank
 * payments are "processing" until the money clears (about 4 business days).
 */
export async function applyCheckoutSession(session: Stripe.Checkout.Session, accountId: string) {
  const db = adminClient();
  if (!db || session.status !== "complete") return;
  const invoice = await invoiceFor(session, accountId);
  if (!invoice || invoice.status === "paid" || invoice.status === "void") return;

  const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null;
  const method = session.metadata?.method === "bank" ? "bank" : "card";
  const platformFee = Number(session.metadata?.cuadrix_fee_cents ?? 0) || 0;

  if (session.payment_status === "paid") {
    const fee = paymentIntentId ? await actualStripeFee(paymentIntentId, accountId) : null;
    const { error } = await db
      .from("invoices")
      .update({
        status: "paid",
        paid_at: new Date().toISOString(),
        paid_method: method,
        stripe_checkout_session_id: session.id,
        stripe_payment_intent_id: paymentIntentId,
        stripe_fee_cents: fee,
        platform_fee_cents: platformFee,
      })
      .eq("id", invoice.id)
      .in("status", ["open", "processing"]);
    if (error) console.error("mark invoice paid failed", error);
    else await tellOwnerPaid(invoice.id, "invoicePaid");
  } else if (invoice.status === "open") {
    const { error } = await db
      .from("invoices")
      .update({
        status: "processing",
        paid_method: method,
        stripe_checkout_session_id: session.id,
        stripe_payment_intent_id: paymentIntentId,
      })
      .eq("id", invoice.id)
      .eq("status", "open");
    if (error) console.error("mark invoice processing failed", error);
    else await tellOwnerPaid(invoice.id, "paymentProcessing");
  }
}

/** A push to the owner's phone (store app): who paid and how much. */
async function tellOwnerPaid(invoiceId: string, kind: "invoicePaid" | "paymentProcessing") {
  const db = adminClient();
  if (!db) return;
  const { data } = await db.from("invoices").select("id, business_id, total_cents, customers (name)").eq("id", invoiceId).maybeSingle();
  if (!data) return;
  const customer = (Array.isArray(data.customers) ? data.customers[0] : data.customers) as { name: string } | null;
  await notifyBusiness(data.business_id as string, {
    kind, customer: customer?.name ?? "", amount: formatMoney(Number(data.total_cents), "en"), url: `/invoices/${data.id}`,
  }, db);
}

/** A bank payment bounced: the invoice is open again so the customer can retry. */
export async function applyCheckoutFailed(session: Stripe.Checkout.Session, accountId: string) {
  const db = adminClient();
  if (!db) return;
  const invoice = await invoiceFor(session, accountId);
  if (!invoice || invoice.status !== "processing") return;
  const { error } = await db
    .from("invoices")
    .update({ status: "open", paid_method: null })
    .eq("id", invoice.id)
    .eq("status", "processing")
    .eq("stripe_checkout_session_id", session.id);
  if (error) console.error("reopen invoice failed", error);
}

/**
 * The customer just came back from Stripe's payment page. Check with Stripe
 * right away, so they (and the owner) see "Paid" without waiting for the webhook.
 */
export async function confirmReturn(token: string, sessionId: string) {
  const db = adminClient();
  if (!db || !/^cs_[A-Za-z0-9_]{10,200}$/.test(sessionId)) return;
  try {
    const { data: invoice } = await db
      .from("invoices")
      .select("id, business_id, status")
      .eq("public_token", token)
      .maybeSingle();
    if (!invoice || invoice.status === "paid" || invoice.status === "void") return;
    const { data: setup } = await db
      .from("business_payments")
      .select("stripe_account_id")
      .eq("business_id", invoice.business_id)
      .maybeSingle();
    if (!setup) return;
    const session = await stripe().checkout.sessions.retrieve(sessionId, {}, { stripeAccount: setup.stripe_account_id });
    if (session.metadata?.invoice_id !== invoice.id) return;
    await applyCheckoutSession(session, setup.stripe_account_id);
  } catch (error) {
    console.error("confirmReturn failed", error);
  }
}

export type PaymentsCheck = {
  stripe: "ok" | "missing" | "invalid" | "other";
  testMode: boolean;
  webhook: "ok" | "missing" | "wrong";
  database: "ok" | "missing" | "invalid" | "needsFile";
  /** What Supabase said when the secret key didn't work, to help fix it. */
  databaseDetail?: string;
};

/** For the owner's check page: is each payments setting in place and working? */
export async function checkPayments(): Promise<PaymentsCheck> {
  let stripeState: PaymentsCheck["stripe"] = "missing";
  if (process.env.STRIPE_SECRET_KEY?.trim()) {
    try {
      await stripe().balance.retrieve();
      stripeState = "ok";
    } catch (error) {
      const type = (error as { type?: string }).type;
      stripeState = type === "StripeAuthenticationError" || type === "StripePermissionError" ? "invalid" : "other";
    }
  }

  const hook = webhookSecret;
  const webhook: PaymentsCheck["webhook"] = !hook ? "missing" : hook.startsWith("whsec_") ? "ok" : "wrong";

  let database: PaymentsCheck["database"] = "missing";
  let databaseDetail: string | undefined;
  const db = adminClient();
  if (db) {
    const { error } = await db.from("business_payments").select("business_id").limit(1);
    if (!error) database = "ok";
    else if (error.code === "42P01" || error.code === "PGRST205") database = "needsFile";
    else {
      database = "invalid";
      databaseDetail = [error.code, error.message, error.hint].filter(Boolean).join(": ").slice(0, 300);
    }
  }
  return { stripe: stripeState, testMode: stripeTestMode, webhook, database, databaseDetail };
}

/**
 * Before a customer sees the invoice, make sure we know whether the owner can
 * take payments yet. Stripe may finish checking the owner's account after the
 * owner last opened Cobros, and doesn't always send an update for it.
 */
export async function refreshForInvoice(token: string) {
  const db = adminClient();
  if (!db) return;
  try {
    const { data: invoice } = await db
      .from("invoices")
      .select("business_id, status")
      .eq("public_token", token)
      .maybeSingle();
    if (!invoice || invoice.status !== "open") return;
    const { data: setup } = await db
      .from("business_payments")
      .select("stripe_account_id, charges_enabled, bank_enabled")
      .eq("business_id", invoice.business_id)
      .maybeSingle();
    if (!setup || (setup.charges_enabled && setup.bank_enabled)) return;
    await refreshAccount(setup.stripe_account_id);
  } catch (error) {
    console.error("refreshForInvoice failed", error);
  }
}

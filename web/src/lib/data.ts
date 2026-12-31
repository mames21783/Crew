import { deliveryOf, type Delivery } from "./delivery";
import "server-only";
import { jobTotal, signedChangeCents, type ChangeOrder } from "@/lib/change-orders";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isTrade, type TradeKey } from "@/config/trades";
import { adminClient } from "@/lib/supabase/admin";
import { getSupportSession, logSupportVisit } from "@/lib/support";
import type { CustomerSource } from "@/config/sources";
import { dueFollowups, type Followup, type FollowupSource } from "@/lib/followups";
import { readCustomItems, type CustomItem } from "@/lib/custom-items";
import { periodRange, type ReportCustomer, type ReportEstimate, type ReportInvoice } from "@/lib/report";
import { fillMissingTexts, loadTexts } from "@/lib/bilingual";
import { isDemoEmail } from "@/lib/demo";
import { customerLine, ownerLine, ownerWords, readTexts, withoutLines, type EstimateTexts, type Lang } from "@/lib/texts";
import { getLang } from "@/lib/i18n";

/**
 * The database client for reading the business's data: the person's own
 * (with the access rules) normally, or the server's while Cuadrix support is
 * viewing with the owner's permission. Writes always use createClient(), so
 * support can never change anything: the access rules refuse it.
 */
export async function readDb() {
  if (await getSupportSession()) return adminClient()!;
  return createClient();
}

/** What Cuadrix support may change in an owner's app. Never money, banking, the plan or the owner's own details. */
export type SupportEditArea = "customers" | "estimates" | "prices" | "trades";

/**
 * The database client for a change. Owners and office staff use their own
 * (with the access rules). Cuadrix support gets the server's client only for
 * the areas above, and every change is written to the owner's visit list.
 * Returns null when the change isn't allowed.
 */
export async function writeDb(role: Role, area: SupportEditArea, what: string) {
  if (role === "owner" || role === "office") return createClient();
  if (role !== "support") return null;
  const session = await getSupportSession();
  const db = adminClient();
  if (!session || !db) return null;
  await logSupportVisit(session, `changed ${area}: ${what}`);
  return db;
}

function toBusiness(b: Business): Business {
  return {
    ...b, trades: (b.trades ?? []).filter(isTrade), price_book: b.price_book ?? {}, calc_settings: b.calc_settings ?? {},
    custom_items: readCustomItems(b.custom_items), custom_items_ready: "custom_items" in b,
  };
}

/** "support" is Cuadrix looking at the app with the owner's permission: view only. */
export type Role = "owner" | "office" | "crew_lead" | "worker" | "support";
/** The main trade (the first one picked). "both" is from before a business could pick several. */
export type Trade = TradeKey | "both";

export type Business = {
  id: string;
  name: string;
  owner_name: string;
  phone: string;
  trade: Trade;
  /** Every kind of work the business does. */
  trades: TradeKey[];
  /** The owner's own material prices in cents, by material key. Missing keys use starting estimates. */
  price_book: Record<string, number>;
  /** The owner's own calculator measurements. Missing keys use defaults. */
  calc_settings: Record<string, number>;
  /** The owner's own materials and line items. Empty before 0013 is run. */
  custom_items: CustomItem[];
  /** False when the custom_items column doesn't exist yet (0013 not run). */
  custom_items_ready: boolean;
  owner_language: "es" | "en";
  /** The owner's logo in the "logos" storage bucket. Null when none (or before 0015 is run). */
  logo_path?: string | null;
};

export type Customer = {
  id: string;
  business_id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  language: "en" | "es";
  notes: string;
  /** Where the customer came from. Empty if not known (or before 0011 was run). */
  source?: CustomerSource;
  archived: boolean;
  created_at: string;
};

export type Viewer = {
  id: string;
  email: string | null;
  phone: string | null;
};

/** The signed-in person, verified on the server. Sends to /login if signed out. */
export const getViewer = cache(async (): Promise<Viewer> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/login");
  return {
    id: claims.sub,
    email: (claims.email as string | undefined) || null,
    phone: (claims.phone as string | undefined) || null,
  };
});

/** The viewer's business and role, or null if they haven't set one up yet. */
export const getMembership = cache(
  async (): Promise<{ business: Business; role: Role } | null> => {
    const viewer = await getViewer();
    const support = await getSupportSession();
    if (support) {
      const { data } = await adminClient()!.from("businesses").select("*").eq("id", support.businessId).maybeSingle();
      if (data) return { business: toBusiness(data as Business), role: "support" as Role };
    }
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("business_members")
      // "*" so a column added by a newer setup file never breaks sign-in before that file is run.
      .select("role, businesses (*)")
      .eq("user_id", viewer.id)
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    let business = Array.isArray(data.businesses) ? data.businesses[0] : data.businesses;
    // Crew leads and workers can't read the business row (prices live there, 0021):
    // the server gives them only its name, language and logo.
    if (!business && (data.role === "crew_lead" || data.role === "worker")) {
      const { data: row } = await supabase.from("business_members").select("business_id").eq("user_id", viewer.id).limit(1).maybeSingle();
      const admin = adminClient();
      const { data: basic } = row && admin
        ? await admin.from("businesses").select("id, name, owner_name, owner_language, logo_path").eq("id", row.business_id).maybeSingle()
        : { data: null };
      if (basic) business = { ...basic, phone: "", trade: "both", trades: [], price_book: {}, calc_settings: {} };
    }
    if (!business) return null;
    return { business: toBusiness(business as Business), role: data.role as Role };
  },
);

/**
 * Use on every owner page: sends to onboarding if there's no business yet.
 * Crew leaders and workers only have "Mi día" (/dia), so they are sent there:
 * the owner screens (money, estimates, customers) are never theirs.
 */
export async function requireBusiness() {
  const membership = await getMembership();
  if (!membership) redirect("/onboarding");
  if (membership.role === "crew_lead" || membership.role === "worker") redirect("/dia");
  return membership;
}

export async function listCustomers(search?: string): Promise<Customer[]> {
  const { business } = await requireBusiness();
  const supabase = await readDb();
  let query = supabase
    .from("customers")
    .select("*")
    .eq("business_id", business.id)
    .eq("archived", false)
    .order("name", { ascending: true })
    .limit(1000);
  const term = search?.trim();
  if (term) {
    // Commas, brackets, quotes and backslashes break the filter string,
    // so they become wildcards (*) that match anything.
    const safe = term.replace(/[,()"\\]/g, "*");
    query = query.or(`name.ilike.%${safe}%,phone.ilike.%${safe}%,address.ilike.%${safe}%`);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Customer[];
}

export async function countCustomers(): Promise<number> {
  const { business } = await requireBusiness();
  const supabase = await readDb();
  const { count, error } = await supabase
    .from("customers")
    .select("id", { count: "exact", head: true })
    .eq("business_id", business.id)
    .eq("archived", false);
  if (error) throw error;
  return count ?? 0;
}

/** How many estimates the business has. The first steps are over once the first one is sent. */
export async function countEstimates(): Promise<number> {
  const { business } = await requireBusiness();
  const supabase = await readDb();
  const { count, error } = await supabase
    .from("estimates")
    .select("id", { count: "exact", head: true })
    .eq("business_id", business.id);
  if (error) throw error;
  return count ?? 0;
}

/** For choosing where a first step goes next. If the count fails, the normal screen opens: the work is saved either way. */
export async function hasEstimates(n: 0 | 1): Promise<boolean> {
  return countEstimates().then((count) => count === n, (error) => { console.error("countEstimates failed", error); return false; });
}

/** Whether the estimate last sent from the Cuadrix number arrived. Null when it never went that way. */
export async function estimateDelivery(estimate: { public_token: string; customers: { id: string; phone: string } | null }): Promise<Delivery | null> {
  if (!estimate.customers) return null;
  const { data, error } = await (await readDb()).from("messages")
    .select("status, created_at, conversations!inner(customer_id, phone)")
    .eq("conversations.customer_id", estimate.customers.id).eq("kind", "estimate").eq("direction", "out")
    .like("body", `%/e/${estimate.public_token}%`)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) {
    console.error("estimateDelivery failed", error.message);
    return null;
  }
  const chat = data?.conversations as unknown as { phone: string } | undefined;
  return deliveryOf(data, chat?.phone ?? "", estimate.customers.phone);
}

export async function getCustomer(id: string): Promise<Customer | null> {
  const { business } = await requireBusiness();
  const supabase = await readDb();
  const { data, error } = await supabase
    .from("customers")
    .select("*")
    .eq("business_id", business.id)
    .eq("id", id)
    .maybeSingle();
  if (error) {
    // A badly formed id (a mistyped or cut-off link) is "not found", not a crash.
    if (error.code === "22P02") return null;
    throw error;
  }
  return (data as Customer) ?? null;
}

export type EstimateStatus = "draft" | "sent" | "accepted" | "declined";
export type ItemKind = "labor" | "material" | "other";

export type EstimateItem = {
  id: string;
  position: number;
  kind: ItemKind;
  description: string;
  description_customer: string;
  quantity: number;
  unit_price_cents: number;
};

export type Estimate = {
  id: string;
  business_id: string;
  customer_id: string;
  number: number;
  title: string;
  message: string;
  notes: string;
  tax_percent: number;
  discount_kind: "percent" | "amount";
  discount_value: number;
  discount_cents: number;
  subtotal_cents: number;
  tax_cents: number;
  total_cents: number;
  valid_until: string | null;
  status: EstimateStatus;
  public_token: string;
  sent_at: string | null;
  viewed_at: string | null;
  responded_at: string | null;
  responder_name: string;
  created_at: string;
  customers: { id: string; name: string; phone: string; email: string; language: "en" | "es" } | null;
  /** Its change orders (listEstimates only). */
  changes?: ChangeOrder[];
};

export type EstimateWithItems = Estimate & { estimate_items: EstimateItem[] };

const ESTIMATE_FIELDS =
  "id, business_id, customer_id, number, title, message, notes, tax_percent, discount_kind, discount_value, discount_cents, subtotal_cents, tax_cents, total_cents, valid_until, status, public_token, sent_at, viewed_at, responded_at, responder_name, created_at, customers (id, name, phone, email, language)";

/** Numbers come back from Postgres numeric columns as strings. */
function toEstimate<T extends Estimate>(row: Record<string, unknown>): T {
  const customers = Array.isArray(row.customers) ? row.customers[0] : row.customers;
  return {
    ...row,
    customers: customers ?? null,
    tax_percent: Number(row.tax_percent),
    discount_value: Number(row.discount_value ?? 0),
    discount_cents: Number(row.discount_cents ?? 0),
    subtotal_cents: Number(row.subtotal_cents),
    tax_cents: Number(row.tax_cents),
    total_cents: Number(row.total_cents),
  } as T;
}

// ---------------------------------------------------------------
// The owner reads estimates and invoices in the app's language (the customer's copy is
// unchanged). Each row's title, message and lines are swapped for that language's version.
// ---------------------------------------------------------------
type Words = { title: string; message?: string; customers: { language: "en" | "es" } | null };
type Line = { position: number; description: string; description_customer: string };

function inLang<T extends Words>(row: T, texts: EstimateTexts | undefined, lang: Lang): T {
  const words = ownerWords(row, texts, lang);
  return { ...row, title: words.title, ...(row.message === undefined ? {} : { message: words.message }) };
}

/**
 * Asked for together with an estimate (or, from an invoice, its estimate), so its two
 * languages come back in the same trip to the database instead of a second one after it.
 */
const ESTIMATE_TEXTS = "estimate_texts (texts)";
const INVOICE_TEXTS = "estimates (estimate_texts (texts))";

/** True when the database can't join the texts (setup file 0017 not run): ask without them. */
function textsJoinFailed(error: { code?: string } | null) {
  return Boolean(error?.code && (error.code.startsWith("PGRST2") || error.code === "42P01"));
}

/**
 * Takes the joined texts off each row (they never go to the phone with the list) and keeps
 * them by estimate. Null when the rows were read without them.
 */
function takeTexts(rows: Record<string, unknown>[], estimateOf: (r: Record<string, unknown>) => unknown): Map<string, EstimateTexts> | null {
  const one = (v: unknown) => (Array.isArray(v) ? v[0] : v) as Record<string, unknown> | null | undefined;
  if (!rows.length || !rows.every((r) => "estimate_texts" in r || "estimates" in r)) return null;
  const out = new Map<string, EstimateTexts>();
  for (const row of rows) {
    const holder = "estimate_texts" in row ? row : one(row.estimates);
    const texts = one(holder?.estimate_texts)?.texts;
    const id = estimateOf(row);
    if (texts && typeof id === "string") out.set(id, readTexts(texts));
    delete row.estimate_texts;
    delete row.estimates;
  }
  return out;
}

/**
 * Rows in the app's language. `estimateOf` gives the estimate whose texts a row uses.
 * `known` is the texts already read with the rows; without it they are read now.
 */
async function localize<T extends Words>(rows: T[], estimateOf: (r: T) => string | null | undefined, known?: Map<string, EstimateTexts> | null): Promise<T[]> {
  if (!rows.length) return rows;
  const [lang, db] = await Promise.all([getLang(), readDb()]);
  const texts = known ?? (await loadTexts(db, rows.map((r) => estimateOf(r) ?? "")));
  return rows.map((r) => inLang(r, texts.get(estimateOf(r) ?? ""), lang));
}

/** One estimate or invoice and its lines in the app's language. `ownLines`: the lines aren't the estimate's (a deposit). */
async function localizeOne<T extends Words, I extends Line>(row: T, estimateId: string | null, items: I[], ownLines = false): Promise<{ row: T; items: I[] }> {
  // An estimate saved before both languages were kept gets them the first time the owner opens it.
  const { business, role } = await requireBusiness();
  if ((role === "owner" || role === "office") && !isDemoEmail((await getViewer()).email)) {
    await fillMissingTexts(await createClient(), business.id, estimateId).catch((e) => console.error("fillMissingTexts failed", e));
  }
  const [lang, db] = await Promise.all([getLang(), readDb()]);
  const saved = estimateId ? (await loadTexts(db, [estimateId])).get(estimateId) : undefined;
  const texts = ownLines ? withoutLines(saved) : saved;
  const customerLang = row.customers?.language ?? "en";
  return {
    row: inLang(row, texts, lang),
    // The customer's copy is filled in with what they read (the edit form shows it beside the owner's).
    items: items.map((i) => ({ ...i, description: ownerLine(i, texts, lang, customerLang), description_customer: customerLine(i) })),
  };
}

export async function listEstimates(customerId?: string, limit = 200): Promise<Estimate[]> {
  const { business } = await requireBusiness();
  const supabase = await readDb();
  const run = (fields: string) => {
    let query = supabase
      .from("estimates")
      .select(fields)
      .eq("business_id", business.id)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (customerId) query = query.eq("customer_id", customerId);
    return query;
  };
  let { data, error } = await run(`${ESTIMATE_FIELDS}, ${ESTIMATE_TEXTS}, customer_documents (kind, status, amount_cents)`);
  if (textsJoinFailed(error)) ({ data, error } = await run(ESTIMATE_FIELDS));
  if (error) throw error;
  const rows = ((data ?? []) as unknown as Record<string, unknown>[]).map(({ customer_documents: docs, ...row }): Record<string, unknown> =>
    ({ ...row, changes: ((docs ?? []) as (ChangeOrder & { kind: string })[]).filter((d) => d.kind === "change_order") }));
  const known = takeTexts(rows, (r) => r.id);
  return localize(rows.map((row) => toEstimate<Estimate>(row)), (e) => e.id, known);
}

export async function getEstimate(id: string): Promise<EstimateWithItems | null> {
  const { business } = await requireBusiness();
  const supabase = await readDb();
  const { data, error } = await supabase
    .from("estimates")
    .select(`${ESTIMATE_FIELDS}, estimate_items (id, position, kind, description, description_customer, quantity, unit_price_cents)`)
    .eq("business_id", business.id)
    .eq("id", id)
    .order("position", { referencedTable: "estimate_items", ascending: true })
    .maybeSingle();
  if (error) {
    // A badly formed id is "not found", not a crash.
    if (error.code === "22P02") return null;
    throw error;
  }
  if (!data) return null;
  const row = data as Record<string, unknown>;
  const items = ((row.estimate_items as Record<string, unknown>[]) ?? []).map((i) => ({
    ...i,
    quantity: Number(i.quantity),
    unit_price_cents: Number(i.unit_price_cents),
  })) as EstimateItem[];
  const local = await localizeOne(toEstimate<Estimate>(row), String(row.id), items);
  return { ...local.row, estimate_items: local.items };
}

/** Numbers for the home screen tiles. */
export async function estimateStats() {
  const { business } = await requireBusiness();
  const supabase = await readDb();
  const monthStart = periodRange("month").from;
  const [{ data, error }, changes] = await Promise.all([
    supabase
      .from("estimates")
      .select("status, total_cents, responded_at")
      .eq("business_id", business.id)
      .in("status", ["sent", "accepted"])
      .limit(1000),
    // A signed change order counts in the month it was signed. Extra: without it, Home still loads.
    supabase.from("customer_documents").select("status, amount_cents, estimates!inner (status)")
      .eq("business_id", business.id).eq("kind", "change_order").eq("estimates.status", "accepted")
      .in("status", ["signed", "complete"]).gte("signed_at", monthStart.toISOString()).limit(1000),
  ]);
  if (changes.error) console.error("change orders not read for the month", changes.error.message);
  if (error) throw error;
  let waiting = 0;
  let acceptedThisMonth = signedChangeCents(changes.data ?? []);
  for (const row of data ?? []) {
    const total = Number(row.total_cents);
    if (row.status === "sent") waiting += total;
    else if (row.responded_at && new Date(row.responded_at) >= monthStart) acceptedThisMonth += total;
  }
  return { waiting, acceptedThisMonth };
}

// ---------------------------------------------------------------
// Invoices and payments
// ---------------------------------------------------------------
export type InvoiceStatus = "open" | "processing" | "paid" | "void";
/** full: the whole job. deposit: part up front. balance: the rest after the deposit. */
export type InvoiceKind = "full" | "deposit" | "balance";
export type PaidMethod = "card" | "bank" | "cash" | "check" | "zelle" | "venmo" | "other";

export type Invoice = {
  id: string;
  business_id: string;
  customer_id: string;
  estimate_id: string | null;
  kind: InvoiceKind;
  /** On a balance invoice: the deposit taken off the job total. */
  deposit_cents: number;
  number: number;
  title: string;
  message: string;
  subtotal_cents: number;
  discount_cents: number;
  tax_percent: number;
  tax_cents: number;
  total_cents: number;
  status: InvoiceStatus;
  public_token: string;
  sent_at: string | null;
  viewed_at: string | null;
  paid_at: string | null;
  paid_method: PaidMethod | null;
  paid_note: string;
  stripe_fee_cents: number | null;
  platform_fee_cents: number;
  created_at: string;
  customers: { id: string; name: string; phone: string; email: string; language: "en" | "es" } | null;
};

export type InvoiceItem = Omit<EstimateItem, "id"> & { id: string };
export type InvoiceWithItems = Invoice & { invoice_items: InvoiceItem[] };

const INVOICE_FIELDS =
  "id, business_id, customer_id, estimate_id, kind, deposit_cents, number, title, message, subtotal_cents, discount_cents, tax_percent, tax_cents, total_cents, status, public_token, sent_at, viewed_at, paid_at, paid_method, paid_note, stripe_fee_cents, platform_fee_cents, created_at, customers (id, name, phone, email, language)";

function toInvoice<T extends Invoice>(row: Record<string, unknown>): T {
  const customers = Array.isArray(row.customers) ? row.customers[0] : row.customers;
  const n = (v: unknown) => Number(v ?? 0);
  return {
    ...row,
    customers: customers ?? null,
    subtotal_cents: n(row.subtotal_cents),
    discount_cents: n(row.discount_cents),
    tax_percent: n(row.tax_percent),
    tax_cents: n(row.tax_cents),
    total_cents: n(row.total_cents),
    deposit_cents: n(row.deposit_cents),
    kind: (row.kind as InvoiceKind) ?? "full",
    platform_fee_cents: n(row.platform_fee_cents),
    stripe_fee_cents: row.stripe_fee_cents == null ? null : n(row.stripe_fee_cents),
  } as T;
}

/** True when the invoices setup file (0006) hasn't been run in Supabase yet. */
function missingTable(error: { code?: string } | null) {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

export async function listInvoices(customerId?: string): Promise<Invoice[]> {
  const { business } = await requireBusiness();
  const supabase = await readDb();
  const run = (fields: string) => {
    let query = supabase
      .from("invoices")
      .select(fields)
      .eq("business_id", business.id)
      .order("created_at", { ascending: false })
      .limit(200);
    if (customerId) query = query.eq("customer_id", customerId);
    return query;
  };
  let { data, error } = await run(`${INVOICE_FIELDS}, ${INVOICE_TEXTS}`);
  if (textsJoinFailed(error) && !missingTable(error)) ({ data, error } = await run(INVOICE_FIELDS));
  if (missingTable(error)) return [];
  if (error) throw error;
  const rows = (data ?? []) as unknown as Record<string, unknown>[];
  const known = takeTexts(rows, (r) => r.estimate_id);
  return localize(rows.map((row) => toInvoice<Invoice>(row)), (i) => i.estimate_id, known);
}

export async function getInvoice(id: string): Promise<InvoiceWithItems | null> {
  const { business } = await requireBusiness();
  const supabase = await readDb();
  const { data, error } = await supabase
    .from("invoices")
    .select(`${INVOICE_FIELDS}, invoice_items (id, position, kind, description, description_customer, quantity, unit_price_cents)`)
    .eq("business_id", business.id)
    .eq("id", id)
    .order("position", { referencedTable: "invoice_items", ascending: true })
    .maybeSingle();
  if (error) {
    if (error.code === "22P02" || missingTable(error)) return null;
    throw error;
  }
  if (!data) return null;
  const row = data as Record<string, unknown>;
  const items = ((row.invoice_items as Record<string, unknown>[]) ?? []).map((i) => ({
    ...i,
    quantity: Number(i.quantity),
    unit_price_cents: Number(i.unit_price_cents),
  })) as InvoiceItem[];
  const invoice = toInvoice<Invoice>(row);
  const local = await localizeOne(invoice, invoice.estimate_id, items, invoice.kind === "deposit");
  return { ...local.row, invoice_items: local.items };
}

export type EstimateInvoice = { id: string; number: number; status: InvoiceStatus; kind: InvoiceKind; total_cents: number; created_at: string; sent_at: string | null };

/**
 * Every invoice made from an estimate (there can be a deposit and a balance), and whether any of
 * them is paid or being paid, which locks the estimate against changes.
 */
export async function invoicesForEstimate(estimateId: string): Promise<{ list: EstimateInvoice[]; locked: boolean }> {
  const { business } = await requireBusiness();
  const supabase = await readDb();
  const { data, error } = await supabase
    .from("invoices")
    .select("id, number, status, kind, total_cents, created_at, sent_at")
    .eq("business_id", business.id)
    .eq("estimate_id", estimateId)
    .order("number");
  if (missingTable(error)) return { list: [], locked: false };
  if (error) throw error;
  const list = (data ?? []).map((i) => ({ ...i, total_cents: Number(i.total_cents) })) as EstimateInvoice[];
  return { list, locked: list.some((i) => i.status === "paid" || i.status === "processing") };
}

export type PaymentSetup = {
  stripe_account_id: string;
  charges_enabled: boolean;
  bank_enabled: boolean;
  details_submitted: boolean;
};

/** The business's Stripe connection. Null if not connected; undefined if the setup file isn't run yet. */
export async function getPaymentSetup(): Promise<PaymentSetup | null | undefined> {
  const { business } = await requireBusiness();
  const supabase = await readDb();
  const { data, error } = await supabase
    .from("business_payments")
    .select("stripe_account_id, charges_enabled, bank_enabled, details_submitted")
    .eq("business_id", business.id)
    .maybeSingle();
  if (missingTable(error)) return undefined;
  if (error) throw error;
  return (data as PaymentSetup) ?? null;
}

/** Money owed on open invoices, for the home screen. Reads only the totals, so Home opens fast. */
export async function owedTotal(): Promise<number> {
  const { business } = await requireBusiness();
  const supabase = await readDb();
  const { data, error } = await supabase
    .from("invoices")
    .select("total_cents")
    .eq("business_id", business.id)
    .in("status", ["open", "processing"])
    .limit(1000);
  if (missingTable(error)) return 0;
  if (error) throw error;
  return (data ?? []).reduce((sum, row) => sum + Number(row.total_cents), 0);
}

/** Money owed and money collected this month, for the Cobros screen. */
export function invoiceStats(invoices: Invoice[]) {
  const monthStart = periodRange("month").from;
  let owed = 0;
  let collectedThisMonth = 0;
  for (const i of invoices) {
    if (i.status === "open" || i.status === "processing") owed += i.total_cents;
    else if (i.status === "paid" && i.paid_at && new Date(i.paid_at) >= monthStart) collectedThisMonth += i.total_cents;
  }
  return { owed, collectedThisMonth };
}

// ---------------------------------------------------------------
// "Para hoy": who to get back to
// ---------------------------------------------------------------
const FOLLOWUP_BASE = "id, number, title, total_cents, public_token, sent_at, viewed_at, created_at, customers (id, name, phone, email, language)";

/** Sent estimates with no answer and open invoices, with when each was last nudged. */
export async function listFollowups(): Promise<Followup[]> {
  const { business, role } = await requireBusiness();
  const supabase = await readDb();
  const load = async (table: "estimates" | "invoices", status: string, extra: string) => {
    const run = (fields: string) =>
      supabase.from(table).select(fields).eq("business_id", business.id).eq("status", status)
        .order("created_at", { ascending: false }).limit(300);
    const join = table === "estimates" ? ESTIMATE_TEXTS : INVOICE_TEXTS;
    let { data, error } = await run(`${FOLLOWUP_BASE}${extra}, followup_at, ${join}`);
    if (textsJoinFailed(error)) ({ data, error } = await run(`${FOLLOWUP_BASE}${extra}, followup_at`));
    // 42703: the follow-up setup file (0010) isn't run yet, so nothing has been nudged.
    if (error?.code === "42703") ({ data, error } = await run(`${FOLLOWUP_BASE}${extra}`));
    if (missingTable(error)) return { rows: [] as FollowupSource[], known: null };
    if (error) throw error;
    const raw = (data ?? []) as unknown as Record<string, unknown>[];
    const known = takeTexts(raw, (r) => (table === "estimates" ? r.id : r.estimate_id));
    const rows = raw.map((row) => ({
      ...row,
      customers: (Array.isArray(row.customers) ? row.customers[0] : row.customers) ?? null,
      total_cents: Number(row.total_cents),
      followup_at: (row.followup_at as string | null | undefined) ?? null,
    })) as FollowupSource[];
    return { rows, known };
  };
  const [estimates, invoices] = await Promise.all([
    load("estimates", "sent", ", valid_until"),
    // Unpaid invoices are money, which admin mode never sees.
    role === "support" ? Promise.resolve({ rows: [] as FollowupSource[], known: null }) : load("invoices", "open", ", estimate_id"),
  ]);
  const estimateOf = (r: FollowupSource) => (r as FollowupSource & { estimate_id?: string | null }).estimate_id ?? null;
  const [e, i] = await Promise.all([
    localize(estimates.rows, (r) => r.id, estimates.known),
    localize(invoices.rows, estimateOf, invoices.known),
  ]);
  return dueFollowups(e, i);
}

// ---------------------------------------------------------------
// Customer notes
// ---------------------------------------------------------------
export type CustomerNote = { id: string; body: string; created_at: string };

export async function listCustomerNotes(customerId: string): Promise<CustomerNote[]> {
  const { business } = await requireBusiness();
  const supabase = await readDb();
  const { data, error } = await supabase
    .from("customer_notes")
    .select("id, body, created_at")
    .eq("business_id", business.id)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .limit(200);
  // Before 0011 is run there are simply no notes yet.
  if (missingTable(error)) return [];
  if (error) throw error;
  return (data ?? []) as CustomerNote[];
}

// ---------------------------------------------------------------
// "Tu negocio" report
// ---------------------------------------------------------------
/** Everything the report needs since a date (open invoices are always included). */
export async function reportData(since: Date): Promise<{ estimates: ReportEstimate[]; invoices: ReportInvoice[]; customers: ReportCustomer[] }> {
  const { business } = await requireBusiness();
  const supabase = await createClient();
  const from = since.toISOString();
  const [est, inv, cust] = await Promise.all([
    supabase.from("estimates").select("status, total_cents, sent_at, responded_at, created_at, customer_documents (kind, status, amount_cents)")
      .eq("business_id", business.id).neq("status", "draft").or(`created_at.gte."${from}",sent_at.gte."${from}"`).limit(5000),
    supabase.from("invoices").select("customer_id, status, total_cents, tax_cents, paid_at, paid_method, stripe_fee_cents, platform_fee_cents")
      .eq("business_id", business.id).or(`status.in.(open,processing),paid_at.gte."${from}"`).limit(5000),
    // "*" so the report works before the customer-history file (0011, adds "source") is run.
    supabase.from("customers").select("*").eq("business_id", business.id).limit(5000),
  ]);
  if (est.error) throw est.error;
  if (inv.error && !missingTable(inv.error)) throw inv.error;
  if (cust.error) throw cust.error;
  const n = (v: unknown) => Number(v ?? 0);
  return {
    estimates: (est.data ?? []).map(({ customer_documents: docs, ...e }) => ({
      ...e, total_cents: jobTotal({ status: e.status, total_cents: n(e.total_cents), changes: docs.filter((d) => d.kind === "change_order") }),
    })) as ReportEstimate[],
    invoices: (inv.data ?? []).map((i) => ({
      ...i,
      total_cents: n(i.total_cents),
      tax_cents: n(i.tax_cents),
      platform_fee_cents: n(i.platform_fee_cents),
      stripe_fee_cents: i.stripe_fee_cents == null ? null : n(i.stripe_fee_cents),
    })) as ReportInvoice[],
    customers: (cust.data ?? []).map((c) => ({ id: c.id, source: c.source ?? "", created_at: c.created_at })) as ReportCustomer[],
  };
}

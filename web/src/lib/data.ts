import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isTrade, type TradeKey } from "@/config/trades";

export type Role = "owner" | "office" | "crew_lead" | "worker";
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
  owner_language: "es" | "en";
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
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("business_members")
      // "*" so a column added by a newer setup file never breaks sign-in before that file is run.
      .select("role, businesses (*)")
      .eq("user_id", viewer.id)
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!data?.businesses) return null;
    const business = Array.isArray(data.businesses) ? data.businesses[0] : data.businesses;
    const b = business as Business;
    return {
      business: { ...b, trades: (b.trades ?? []).filter(isTrade), price_book: b.price_book ?? {}, calc_settings: b.calc_settings ?? {} },
      role: data.role as Role,
    };
  },
);

/** Use on every owner page: sends to onboarding if there's no business yet. */
export async function requireBusiness() {
  const membership = await getMembership();
  if (!membership) redirect("/onboarding");
  return membership;
}

export async function listCustomers(search?: string): Promise<Customer[]> {
  const { business } = await requireBusiness();
  const supabase = await createClient();
  let query = supabase
    .from("customers")
    .select("*")
    .eq("business_id", business.id)
    .eq("archived", false)
    .order("name", { ascending: true })
    .limit(500);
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
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("customers")
    .select("id", { count: "exact", head: true })
    .eq("business_id", business.id)
    .eq("archived", false);
  if (error) throw error;
  return count ?? 0;
}

export async function getCustomer(id: string): Promise<Customer | null> {
  const { business } = await requireBusiness();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .select("*")
    .eq("business_id", business.id)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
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

export async function listEstimates(customerId?: string): Promise<Estimate[]> {
  const { business } = await requireBusiness();
  const supabase = await createClient();
  let query = supabase
    .from("estimates")
    .select(ESTIMATE_FIELDS)
    .eq("business_id", business.id)
    .order("created_at", { ascending: false })
    .limit(200);
  if (customerId) query = query.eq("customer_id", customerId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map((row) => toEstimate<Estimate>(row as Record<string, unknown>));
}

export async function getEstimate(id: string): Promise<EstimateWithItems | null> {
  const { business } = await requireBusiness();
  const supabase = await createClient();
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
  return { ...toEstimate<Estimate>(row), estimate_items: items };
}

/** Numbers for the home screen tiles. */
export async function estimateStats() {
  const { business } = await requireBusiness();
  const supabase = await createClient();
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const { data, error } = await supabase
    .from("estimates")
    .select("status, total_cents, responded_at")
    .eq("business_id", business.id)
    .in("status", ["sent", "accepted"])
    .limit(1000);
  if (error) throw error;
  let waiting = 0;
  let acceptedThisMonth = 0;
  for (const row of data ?? []) {
    const total = Number(row.total_cents);
    if (row.status === "sent") waiting += total;
    else if (row.responded_at && new Date(row.responded_at) >= monthStart) acceptedThisMonth += total;
  }
  return { waiting, acceptedThisMonth };
}

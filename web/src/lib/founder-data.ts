import "server-only";
import { isDemoEmail } from "@/lib/demo";
import type { SupabaseClient } from "@supabase/supabase-js";
import { stripeFee } from "@/lib/fees";
import { microsToCents } from "@/lib/costs";

// Everything the founder dashboard reads. Loaded with the full-rights
// client, only after requireFounder(). Built for the early stage: it reads
// recent rows and adds them up here. When Cuadrix has many thousands of
// owners, move the sums into SQL views like usage_monthly.

export type OwnerRow = {
  id: string;
  name: string;
  owner_name: string;
  phone: string;
  trades: string[];
  owner_language: "es" | "en";
  created_at: string;
  email: string | null;
  login_phone: string | null;
  last_sign_in_at: string | null;
  plan: string;
  status: string;
  price_cents: number;
  founding_number: number | null;
  stripe_customer_id: string | null;
  stripe_account_id: string | null;
  payments_ready: boolean;
  customers: number;
  estimates: number;
  estimates_sent: number;
  estimates_accepted: number;
  accepted_cents: number;
  invoices: number;
  collected_cents: number;
  collected_online_cents: number;
  fees_cents: number;
  last_active_at: string | null;
  usage_month_micros: number;
  usage_total_micros: number;
  open_tickets: number;
};

export type SignupStuck = { id: string; email: string | null; phone: string | null; created_at: string; last_sign_in_at: string | null };

export type MonthRow = {
  month: string; // YYYY-MM-01
  signups: number;
  plan_revenue_cents: number;
  plan_stripe_fees_cents: number;
  card_fees_cents: number;
  payments_volume_cents: number;
  usage_cents: number;
  expenses_cents: number;
};

export type Snapshot = {
  ready: { invoices: boolean; founder: boolean; authUsers: boolean };
  owners: OwnerRow[];
  stuck: SignupStuck[];
  months: MonthRow[];
  usageByKindThisMonth: Record<string, { events: number; units: number; cents: number }>;
  openTickets: number;
  openTasks: number;
  overdueTasks: number;
};

function missing(error: { code?: string } | null) {
  return error?.code === "42P01" || error?.code === "PGRST205" || error?.code === "42703" || error?.code === "PGRST204";
}

/** "2026-12-01" for any date in December 2026 (UTC). */
export function monthKey(d: Date | string): string {
  const x = typeof d === "string" ? new Date(d) : d;
  return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

export function lastMonths(n: number, now = new Date()): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(monthKey(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))));
  return out;
}

async function rows<T>(q: PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }>): Promise<{ data: T[]; ok: boolean }> {
  const { data, error } = await q;
  if (error) {
    if (!missing(error)) console.error("founder query failed", error.message);
    return { data: [], ok: false };
  }
  return { data: (data ?? []) as T[], ok: true };
}

type AuthUser = { id: string; email: string | null; phone: string | null; created_at: string; last_sign_in_at: string | null };

async function authUsers(db: SupabaseClient): Promise<{ users: AuthUser[]; ok: boolean }> {
  const users: AuthUser[] = [];
  try {
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      for (const u of data.users) {
        users.push({
          id: u.id,
          email: u.email ?? null,
          phone: u.phone ? `+${u.phone.replace(/^\+/, "")}` : null,
          created_at: u.created_at,
          last_sign_in_at: u.last_sign_in_at ?? null,
        });
      }
      if (data.users.length < 1000) break;
    }
    return { users, ok: true };
  } catch (error) {
    console.error("listUsers failed", error);
    return { users, ok: false };
  }
}

/** Everything for the dashboard, in one pass. */
export async function loadSnapshot(db: SupabaseClient, monthsBack = 12): Promise<Snapshot> {
  const months = lastMonths(monthsBack);
  const since = months[0];
  const thisMonth = months[months.length - 1];
  const now = new Date();

  const [businesses, members, auth, customers, estimates, invoices, payments, subs, billing, usage, expenses, tickets, tasks] = await Promise.all([
    rows<{ id: string; name: string; owner_name: string; phone: string; trades: string[] | null; owner_language: "es" | "en"; created_at: string }>(
      db.from("businesses").select("id, name, owner_name, phone, trades, owner_language, created_at").order("created_at", { ascending: false }).limit(10000),
    ),
    rows<{ business_id: string; user_id: string; role: string }>(db.from("business_members").select("business_id, user_id, role").limit(50000)),
    authUsers(db),
    rows<{ business_id: string }>(db.from("customers").select("business_id").eq("archived", false).limit(100000)),
    rows<{ business_id: string; status: string; total_cents: number; created_at: string; sent_at: string | null; responded_at: string | null }>(
      db.from("estimates").select("business_id, status, total_cents, created_at, sent_at, responded_at").limit(100000),
    ),
    rows<{ business_id: string; status: string; total_cents: number; created_at: string; paid_at: string | null; paid_method: string | null; platform_fee_cents: number }>(
      db.from("invoices").select("business_id, status, total_cents, created_at, paid_at, paid_method, platform_fee_cents").limit(100000),
    ),
    rows<{ business_id: string; stripe_account_id: string; charges_enabled: boolean }>(db.from("business_payments").select("business_id, stripe_account_id, charges_enabled")),
    rows<{ business_id: string; plan: string; status: string; price_cents: number; founding_number: number | null; stripe_customer_id: string | null }>(
      db.from("subscriptions").select("business_id, plan, status, price_cents, founding_number, stripe_customer_id"),
    ),
    rows<{ amount_cents: number; paid_at: string }>(db.from("billing_payments").select("amount_cents, paid_at").gte("paid_at", since).limit(100000)),
    rows<{ month: string; business_id: string | null; kind: string; events: number; units: number; cost_micros: number }>(
      db.from("usage_monthly").select("month, business_id, kind, events, units, cost_micros").limit(100000),
    ),
    rows<{ month: string; amount_cents: number }>(db.from("platform_expenses").select("month, amount_cents").gte("month", since)),
    rows<{ business_id: string; status: string }>(db.from("support_tickets").select("business_id, status").neq("status", "closed").limit(10000)),
    rows<{ due_on: string | null; done_at: string | null }>(db.from("founder_tasks").select("due_on, done_at").is("done_at", null).limit(1000)),
  ]);

  // Demo logins ("Probar demo") are sample data: keep them out of owners, money and sign-up counts.
  // What their AI use cost stays in, because that money was really spent.
  const demoUsers = new Set(auth.users.filter((u) => isDemoEmail(u.email)).map((u) => u.id));
  if (demoUsers.size) {
    const demoBiz = new Set(members.data.filter((m) => demoUsers.has(m.user_id)).map((m) => m.business_id));
    const keep = <T extends { business_id: string }>(list: { data: T[] }) => { list.data = list.data.filter((r) => !demoBiz.has(r.business_id)); };
    businesses.data = businesses.data.filter((b) => !demoBiz.has(b.id));
    [members, customers, estimates, invoices, payments, subs, tickets].forEach((list) => keep(list as { data: { business_id: string }[] }));
    auth.users = auth.users.filter((u) => !demoUsers.has(u.id));
  }

  // People who signed in but never finished setting up their business.
  const memberUsers = new Set(members.data.map((m) => m.user_id));
  const ownerOf = new Map<string, string>();
  for (const m of members.data) if (m.role === "owner" && !ownerOf.has(m.business_id)) ownerOf.set(m.business_id, m.user_id);
  const userById = new Map(auth.users.map((u) => [u.id, u]));
  const stuck = auth.users
    .filter((u) => !memberUsers.has(u.id))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const per = new Map<string, OwnerRow>();
  for (const b of businesses.data) {
    const user = userById.get(ownerOf.get(b.id) ?? "");
    per.set(b.id, {
      id: b.id,
      name: b.name,
      owner_name: b.owner_name,
      phone: b.phone,
      trades: b.trades ?? [],
      owner_language: b.owner_language,
      created_at: b.created_at,
      email: user?.email ?? null,
      login_phone: user?.phone ?? null,
      last_sign_in_at: user?.last_sign_in_at ?? null,
      plan: "pilot",
      status: "pilot",
      price_cents: 0,
      founding_number: null,
      stripe_customer_id: null,
      stripe_account_id: null,
      payments_ready: false,
      customers: 0,
      estimates: 0,
      estimates_sent: 0,
      estimates_accepted: 0,
      accepted_cents: 0,
      invoices: 0,
      collected_cents: 0,
      collected_online_cents: 0,
      fees_cents: 0,
      last_active_at: user?.last_sign_in_at ?? null,
      usage_month_micros: 0,
      usage_total_micros: 0,
      open_tickets: 0,
    });
  }
  const touch = (o: OwnerRow, iso: string | null) => {
    if (iso && (!o.last_active_at || iso > o.last_active_at)) o.last_active_at = iso;
  };

  for (const c of customers.data) {
    const o = per.get(c.business_id);
    if (o) o.customers++;
  }

  const monthMap = new Map<string, MonthRow>(
    months.map((m) => [m, { month: m, signups: 0, plan_revenue_cents: 0, plan_stripe_fees_cents: 0, card_fees_cents: 0, payments_volume_cents: 0, usage_cents: 0, expenses_cents: 0 }]),
  );
  for (const b of businesses.data) {
    const m = monthMap.get(monthKey(b.created_at));
    if (m) m.signups++;
  }

  for (const e of estimates.data) {
    const o = per.get(e.business_id);
    if (!o) continue;
    o.estimates++;
    if (e.status !== "draft") o.estimates_sent++;
    if (e.status === "accepted") {
      o.estimates_accepted++;
      o.accepted_cents += Number(e.total_cents);
    }
    touch(o, e.created_at);
  }

  for (const i of invoices.data) {
    const o = per.get(i.business_id);
    if (!o) continue;
    o.invoices++;
    touch(o, i.created_at);
    if (i.status !== "paid" || !i.paid_at) continue;
    const total = Number(i.total_cents);
    const fee = Number(i.platform_fee_cents ?? 0);
    o.collected_cents += total;
    if (i.paid_method === "card" || i.paid_method === "bank") o.collected_online_cents += total;
    o.fees_cents += fee;
    const m = monthMap.get(monthKey(i.paid_at));
    if (m) {
      m.payments_volume_cents += total;
      m.card_fees_cents += fee;
    }
  }

  for (const p of payments.data) {
    const o = per.get(p.business_id);
    if (!o) continue;
    o.stripe_account_id = p.stripe_account_id;
    o.payments_ready = p.charges_enabled;
  }

  for (const s of subs.data) {
    const o = per.get(s.business_id);
    if (!o) continue;
    o.plan = s.plan;
    o.status = s.status;
    o.price_cents = Number(s.price_cents ?? 0);
    o.founding_number = s.founding_number;
    o.stripe_customer_id = s.stripe_customer_id;
  }

  for (const p of billing.data) {
    const m = monthMap.get(monthKey(p.paid_at));
    if (!m) continue;
    m.plan_revenue_cents += Number(p.amount_cents);
    m.plan_stripe_fees_cents += stripeFee(Number(p.amount_cents), "card");
  }

  const usageByKindThisMonth: Snapshot["usageByKindThisMonth"] = {};
  const usageMicrosByMonth = new Map<string, number>();
  for (const u of usage.data) {
    const key = String(u.month).slice(0, 10);
    const micros = Number(u.cost_micros ?? 0);
    usageMicrosByMonth.set(key, (usageMicrosByMonth.get(key) ?? 0) + micros);
    const o = u.business_id ? per.get(u.business_id) : undefined;
    if (o) {
      o.usage_total_micros += micros;
      if (key === thisMonth) o.usage_month_micros += micros;
    }
    if (key === thisMonth) {
      const k = (usageByKindThisMonth[u.kind] ??= { events: 0, units: 0, cents: 0 });
      k.events += Number(u.events ?? 0);
      k.units += Number(u.units ?? 0);
      k.cents += microsToCents(micros);
    }
  }
  for (const [key, micros] of usageMicrosByMonth) {
    const m = monthMap.get(key);
    if (m) m.usage_cents += microsToCents(micros);
  }

  for (const e of expenses.data) {
    const m = monthMap.get(String(e.month).slice(0, 10));
    if (m) m.expenses_cents += Number(e.amount_cents);
  }

  for (const t of tickets.data) {
    const o = per.get(t.business_id);
    if (o && t.status === "open") o.open_tickets++;
  }

  const today = now.toISOString().slice(0, 10);
  return {
    ready: { invoices: invoices.ok, founder: subs.ok && tickets.ok, authUsers: auth.ok },
    owners: [...per.values()],
    stuck,
    months: [...monthMap.values()],
    usageByKindThisMonth,
    openTickets: tickets.data.filter((t) => t.status === "open").length,
    openTasks: tasks.data.length,
    overdueTasks: tasks.data.filter((t) => t.due_on && t.due_on < today).length,
  };
}

/** Paying in good standing (counts toward monthly recurring revenue). */
export function isPaying(o: Pick<OwnerRow, "status">) {
  return o.status === "active" || o.status === "trialing";
}

/** Monthly recurring revenue from plans, in cents. */
export function mrr(owners: OwnerRow[]) {
  return owners.filter(isPaying).reduce((sum, o) => sum + o.price_cents, 0);
}

export function monthNet(m: MonthRow) {
  return m.plan_revenue_cents - m.plan_stripe_fees_cents + m.card_fees_cents - m.usage_cents - m.expenses_cents;
}

import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "owner" | "office" | "crew_lead" | "worker";
export type Trade = "landscaping" | "cleaning" | "both" | "other";

export type Business = {
  id: string;
  name: string;
  owner_name: string;
  phone: string;
  trade: Trade;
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
      .select("role, businesses (id, name, owner_name, phone, trade, owner_language)")
      .eq("user_id", viewer.id)
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!data?.businesses) return null;
    const business = Array.isArray(data.businesses) ? data.businesses[0] : data.businesses;
    return { business: business as Business, role: data.role as Role };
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

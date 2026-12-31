import "server-only";
import { cache } from "react";
import { jobAddress } from "@/lib/address";
import { logoUrl } from "@/lib/branding";
import { isLinkToken } from "@/lib/link-token";
import type { JobStatus } from "@/lib/schedule";
import { adminClient } from "@/lib/supabase/admin";

export type PublicJob = {
  id: string; businessId: string; day: string; start_time: string | null; status: JobStatus; address: string;
  /** Their request for another day, while it waits for the owner. */
  asked: { day: string | null; note: string } | null;
  business: { name: string; phone: string; logo: string | null };
  customer: { name: string; language: "en" | "es" };
};

const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);

/**
 * The job behind a customer's secret link, or null if the link is no good. Read with the server
 * key: only what the page shows leaves here (never the price, the crew or the owner's notes).
 */
export const getPublicJob = cache(async (token: string): Promise<PublicJob | null> => {
  const db = adminClient();
  if (!db || !isLinkToken(token)) return null;
  const { data, error } = await db.from("jobs")
    .select("id, business_id, day, start_time, status, address, resched_at, resched_day, resched_note, businesses (name, phone, logo_path), customers (name, address, language)")
    .eq("public_token", token).maybeSingle();
  if (error) {
    console.error("public job not read", error.message);
    throw new Error("public job not read");
  }
  const business = one(data?.businesses as unknown as { name: string; phone: string | null; logo_path: string | null } | null);
  const customer = one(data?.customers as unknown as { name: string; address: string | null; language: string } | null);
  if (!data || !business || !customer) return null;
  return {
    id: data.id, businessId: data.business_id, day: data.day, start_time: data.start_time, status: data.status as JobStatus,
    address: jobAddress(data.address ?? "", customer.address ?? ""),
    asked: data.resched_at ? { day: data.resched_day, note: data.resched_note } : null,
    business: { name: business.name, phone: business.phone ?? "", logo: logoUrl(business.logo_path) },
    customer: { name: customer.name, language: customer.language === "es" ? "es" : "en" },
  };
});

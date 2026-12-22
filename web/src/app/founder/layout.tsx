import type { Metadata } from "next";
import Link from "next/link";
import { requireFounder } from "@/lib/founder";
import { FounderNav } from "./FounderNav";

export const metadata: Metadata = { title: "Cuadrix HQ", robots: { index: false, follow: false } };

export default async function FounderLayout({ children }: LayoutProps<"/founder">) {
  const { db } = await requireFounder();
  let openTickets = 0;
  let toSign = 0;
  let newReferrals = 0;
  let newProblems = 0;
  let newErrors = 0;
  if (db) {
    const [tickets, agreements, referrals, problems, errors] = await Promise.all([
      db.from("support_tickets").select("id", { count: "exact", head: true }).eq("status", "open"),
      // Errors (0014 not run yet) just show no badge.
      db.from("cuadrix_agreements").select("id", { count: "exact", head: true }).eq("status", "owner_signed"),
      // Errors (0019 not run yet) just show no badge.
      db.from("referrals").select("id", { count: "exact", head: true }).eq("status", "new"),
      // Errors (0035 not run yet) just show no badge.
      db.from("problem_reports").select("id", { count: "exact", head: true }).eq("status", "new"),
      // Errors (0036 not run yet) just show no badge.
      db.from("app_errors").select("id", { count: "exact", head: true }).eq("status", "new"),
    ]);
    newErrors = errors.count ?? 0;
    newProblems = problems.count ?? 0;
    newReferrals = referrals.count ?? 0;
    openTickets = tickets.count ?? 0;
    toSign = agreements.count ?? 0;
  }
  return (
    <div className="mx-auto min-h-dvh max-w-6xl bg-page px-4 pt-4 pb-16 lg:max-w-[88rem] lg:px-8 lg:pt-6">
      <header className="mb-3 flex items-center gap-3">
        <h1 className="flex-1 text-xl font-extrabold tracking-tight">🛠️ Cuadrix HQ</h1>
        <Link href="/home" className="text-sm font-semibold text-brand">Owner app →</Link>
      </header>
      {/* Laptop: the menu runs down the left and pages get the rest of the width. */}
      <div className="lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:items-start lg:gap-8">
      <FounderNav openTickets={openTickets} toSign={toSign} newReferrals={newReferrals} newProblems={newProblems} newErrors={newErrors} />
      <div className="mt-4 lg:mt-0">
        {db ? (
          children
        ) : (
          <div className="card space-y-2 text-sm">
            <p className="font-bold">One setting is missing</p>
            <p>
              The founder dashboard reads every owner&apos;s data, so it needs <code>SUPABASE_SECRET_KEY</code> in Vercel (Supabase → Project
              Settings → API Keys → Secret keys). Add it, redeploy, and reload this page.
            </p>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}

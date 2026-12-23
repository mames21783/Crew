import Link from "next/link";
import { listPapers } from "@/lib/papers-data";
import { paperStatus } from "@/lib/papers";
import { countCustomers, estimateStats, listEstimates, listFollowups, owedTotal, readDb, requireBusiness } from "@/lib/data";
import { siteOrigin } from "@/lib/origin";
import { FollowupList } from "../today/FollowupList";
import { getT } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { Greeting } from "@/components/Greeting";
import { TodayDate } from "@/components/TodayDate";
import { ChevronRightIcon } from "@/components/Icons";
import { EstimateList } from "../estimates/EstimateList";
import { getPlatformSettings } from "@/lib/billing";
import { loadPilotAgreement } from "@/lib/pilot-agreement";
import { adminClient } from "@/lib/supabase/admin";
import { Suspense } from "react";
import { headers } from "next/headers";
import { HomeSide } from "./HomeSide";
import { UnfinishedEstimates } from "../estimates/UnfinishedEstimates";
import { listJobs } from "@/lib/jobs";
import { jobsForDay, todayIso } from "@/lib/schedule";
import { JobCard } from "../schedule/JobCard";
import { HelpButton } from "@/components/HelpButton";
import { voiceConfigured } from "@/lib/voice";
import { firstSteps } from "@/lib/lessons";
import { isDemoViewer } from "@/lib/demo-server";
import { FirstSteps } from "./FirstSteps";

/** What the pilot agreement card on Home should say: sign it, Cuadrix just signed, or nothing. */
async function agreementCard(businessId: string, role: string): Promise<"sign" | "signed" | "done" | null> {
  if (role !== "owner" || !adminClient()) return null;
  const row = await loadPilotAgreement(await readDb(), businessId);
  if (row === "missing") return null;
  if (!row) return "sign";
  const week = 7 * 24 * 3600 * 1000;
  if (row.status === "complete" && row.cuadrix_signed_at && Date.now() - new Date(row.cuadrix_signed_at).getTime() < week) return "done";
  return "signed";
}

/** True when Cuadrix answered one of this business's messages in the last week. */
async function hasNewReply(businessId: string) {
  const supabase = await readDb();
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const [tickets, requests] = await Promise.all([
    supabase.from("support_tickets").select("id", { count: "exact", head: true })
      .eq("business_id", businessId).eq("status", "answered").gte("replied_at", weekAgo),
    // What they asked with the Help button.
    supabase.from("problem_reports").select("id", { count: "exact", head: true })
      .eq("business_id", businessId).neq("reply", "").gte("updated_at", weekAgo),
  ]);
  return (tickets.count ?? 0) + (requests.count ?? 0) > 0;
}

/** Customer replies the owner hasn't opened yet. 0 before 0016 is run. */
async function unreadMessages(businessId: string) {
  const supabase = await readDb();
  const { data, error } = await supabase.from("conversations").select("unread").eq("business_id", businessId).gt("unread", 0);
  return error ? 0 : (data ?? []).reduce((n, r) => n + Number(r.unread ?? 0), 0);
}

export default async function HomePage() {
  const { business, role } = await requireBusiness();
  const { t, lang } = await getT();
  // Only what Home shows: the 5 newest estimates and the owed total, not every row.
  const today = todayIso();
  // Everything Home shows is asked for at once, so opening the app waits for one trip to the
  // database instead of one after another.
  const [customers, stats, recent, owed, settings, newReply, followups, origin, agreement, unread, jobs, papers, demo] = await Promise.all([
    countCustomers(), estimateStats(), listEstimates(undefined, 5), owedTotal(), getPlatformSettings(), hasNewReply(business.id),
    // The follow-up card is extra: if it fails, Home still loads without it.
    listFollowups().catch((error) => { console.error("listFollowups failed", error); return []; }),
    siteOrigin(),
    agreementCard(business.id, role).catch(() => null),
    unreadMessages(business.id),
    // Extra: Home still loads if the jobs setup file (0021) isn't run or the query fails.
    listJobs(today, today).catch(() => []),
    // Extra: papers expiring within 30 days or expired (0026).
    listPapers().catch(() => []),
    isDemoViewer(),
  ]);
  // A new owner sees their first steps instead of cards that are still empty.
  const steps = role === "support" ? null : firstSteps({
    agreement: agreement === "sign" ? "sign" : agreement ? "signed" : "none",
    customer: customers > 0,
    estimate: recent.length > 0,
    sent: stats.waiting > 0 || recent.some((e) => e.status !== "draft"),
  });
  const brandNew = Boolean(steps) && recent.length === 0;
  const todayJobs = jobsForDay(jobs, today);
  const duePapers = papers.filter((p) => ["soon", "expired"].includes(paperStatus(p.expires_on, today).state));
  const announcement = lang === "es" ? settings.announcement_es : settings.announcement_en || settings.announcement_es;
  const firstName = business.owner_name.split(" ")[0] ?? "";
  // The laptop column is never shown on a phone, so phones skip its queries.
  const phone = /iPhone|Android.+Mobile/.test((await headers()).get("user-agent") ?? "");

  return (
    <main className="px-4 pt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6">
      <div className="min-w-0">
      <p className="truncate text-[13px] text-muted"><TodayDate lang={lang} /> · {business.name}</p>
      <h1 className="mt-0.5 text-2xl font-bold tracking-tight">
        <Greeting t={t} name={firstName} /> 👋
      </h1>

      {announcement && (
        <p className="mt-3 rounded-2xl bg-accent-light px-3.5 py-3 text-sm font-medium text-amber-900">📣 {announcement}</p>
      )}
      {newReply && (
        <Link href="/help" className="mt-3 flex items-center gap-2 rounded-2xl bg-brand-light px-3.5 py-3 text-sm font-semibold text-brand-dark">
          💬 <span className="flex-1">{t.helpNewReply}</span>
          <ChevronRightIcon className="h-4 w-4" />
        </Link>
      )}

      {agreement === "sign" && !steps && (
        <Link href="/agreement" className="mt-3 flex items-center gap-3 rounded-2xl border-2 border-dashed border-amber-400 bg-amber-50 px-3.5 py-3 text-amber-900 active:bg-amber-100">
          <span className="text-2xl" aria-hidden="true">✍️</span>
          <span className="flex-1">
            <span className="block text-[15px] font-bold">{t.agreementHomeCta}</span>
            <span className="block text-[13px]">{t.agreementHomeCtaSub}</span>
          </span>
          <ChevronRightIcon className="h-4 w-4" />
        </Link>
      )}
      {agreement === "done" && (
        <Link href="/agreement" className="mt-3 flex items-center gap-2 rounded-2xl bg-brand-light px-3.5 py-3 text-sm font-semibold text-brand-dark">
          ✅ <span className="flex-1">{t.agreementHomeDone}</span>
          <ChevronRightIcon className="h-4 w-4" />
        </Link>
      )}
      {unread > 0 && (
        <Link href="/messages" className="mt-3 flex items-center gap-2 rounded-2xl bg-[#d9fdd3] px-3.5 py-3 text-sm font-semibold text-[#0b5d2b]">
          💬 <span className="flex-1">{t.homeNewMessages}</span>
          <span className="grid h-6 min-w-6 place-items-center rounded-full bg-[#25d366] px-1.5 text-xs font-bold text-white">{unread}</span>
        </Link>
      )}

      <UnfinishedEstimates t={t} lang={lang} businessId={business.id} max={1} className="mt-3" />

      {steps && <FirstSteps t={t} steps={steps} />}
      {demo && (
        <Link href="/learn" data-testid="home-learn" className="mt-3 flex items-center gap-2 rounded-2xl bg-brand-light px-3.5 py-3 text-[15px] font-bold text-brand-dark">
          🎓 <span className="flex-1">{t.learnDemo}</span>
          <ChevronRightIcon className="h-4 w-4" />
        </Link>
      )}

      {!brandNew && <div className="mt-3.5 grid grid-cols-2 gap-2">
        <Link href="/estimates" className="rounded-[14px] border border-line bg-white p-2.5 active:bg-gray-50">
          <p className="text-[19px] font-extrabold tracking-tight text-amber-700">{formatMoney(stats.waiting, lang).replace(/\.00$/, "")}</p>
          <p className="text-[11.5px] font-semibold text-muted">{t.toAccept}</p>
        </Link>
        <Link href="/estimates" className="rounded-[14px] border border-line bg-white p-2.5 active:bg-gray-50">
          <p className="text-[19px] font-extrabold tracking-tight text-brand">{formatMoney(stats.acceptedThisMonth, lang).replace(/\.00$/, "")}</p>
          <p className="text-[11.5px] font-semibold text-muted">{t.acceptedMonth}</p>
        </Link>
      </div>}

      {(!brandNew || customers > 0) && <div className="mt-3.5 space-y-2.5">
        <Link href={customers === 0 ? "/customers/new" : "/estimates/new"}
          className="flex items-center gap-3 rounded-2xl border border-brand bg-brand px-4 py-4 font-bold text-white active:bg-brand-dark">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[13px] bg-white/20 text-2xl" aria-hidden="true">🎙️</span>
          <span className="flex-1 text-[17px] leading-tight">
            {t.newEstimate}
            <span className="mt-0.5 block text-[13px] font-medium opacity-90">{t.homeEstimateSub}</span>
          </span>
          <ChevronRightIcon className="h-5 w-5 opacity-80" />
        </Link>
        <div className="grid grid-cols-2 gap-2.5">
          <Link href="/customers"
            className="flex items-center gap-2.5 rounded-2xl border border-line bg-white px-3 py-3.5 font-bold active:bg-gray-50">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-brand-light text-xl" aria-hidden="true">👥</span>
            <span className="text-[15px] leading-tight">
              {t.homeCustomers}
              <span className="block text-xs font-medium text-muted">{customers}</span>
            </span>
          </Link>
          <Link href="/money"
            className="flex items-center gap-2.5 rounded-2xl border border-line bg-white px-3 py-3.5 font-bold active:bg-gray-50">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-brand-light text-xl" aria-hidden="true">💵</span>
            <span className="text-[15px] leading-tight">
              {t.homeCollect}
              <span className="block text-xs font-medium text-muted">
                {owed > 0 ? `${formatMoney(owed, lang).replace(/\.00$/, "")} ${t.owed.toLowerCase()}` : t.homeCollectSub}
              </span>
            </span>
          </Link>
        </div>
      </div>}

      {todayJobs.length > 0 ? (
        <section className="mt-4" data-testid="home-jobs">
          <div className="flex items-baseline justify-between">
            <h2 className="section-title">📅 {t.homeJobsToday} · {todayJobs.length}</h2>
            <Link href="/schedule" className="text-sm font-semibold text-brand">{t.scheduleTitle}</Link>
          </div>
          <div className="space-y-2.5">
            {todayJobs.slice(0, 3).map((job) => <JobCard key={job.id} job={job} day={today} t={t} lang={lang} href={`/schedule/${job.id}`} />)}
          </div>
        </section>
      ) : role !== "support" && !brandNew && (
        <Link href="/schedule" data-testid="home-schedule" className="mt-3 flex items-center gap-2 rounded-2xl border border-line bg-white px-3.5 py-3 text-sm font-semibold active:bg-gray-50">
          📅 <span className="flex-1">{t.scheduleTitle}<span className="block text-xs font-medium text-muted">{t.homeNoJobsToday}</span></span>
          <ChevronRightIcon className="h-4 w-4 text-gray-400" />
        </Link>
      )}
      {duePapers.length > 0 && (
        <Link href="/papers" data-testid="home-papers" className="mt-3 flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-3 text-sm font-semibold text-amber-900 active:bg-amber-100">
          📋 <span className="flex-1">{t.paperAlertHome} · {duePapers.length}<span className="block truncate text-xs font-medium">{duePapers.map((p) => p.name).join(", ")}</span></span>
          <ChevronRightIcon className="h-4 w-4" />
        </Link>
      )}
      <HelpButton t={t} lang={lang} variant="home" serverVoice={voiceConfigured} />

      {followups.length > 0 && (
        <section className="mt-4">
          <div className="flex items-baseline justify-between">
            <h2 className="section-title">📌 {t.todayTitle} · {followups.length}</h2>
            {followups.length > 3 && (
              <Link href="/today" className="text-sm font-semibold text-brand">{t.seeAll}</Link>
            )}
          </div>
          <FollowupList items={followups.slice(0, 3)} business={business} origin={origin} t={t} lang={lang} />
        </section>
      )}

      {brandNew ? null : customers === 0 ? (
        <Link href="/customers/new" className="card mt-4 flex items-center gap-3 active:bg-gray-50">
          <div className="flex-1">
            <p className="font-semibold">{t.addFirstCustomer}</p>
            <p className="text-sm text-muted">{t.addFirstCustomerSub}</p>
          </div>
          <ChevronRightIcon className="h-5 w-5 text-gray-400" />
        </Link>
      ) : (
        <>
          <div className="flex items-baseline justify-between">
            <h2 className="section-title">{t.recentEstimates}</h2>
            {recent.length > 0 && (
              <Link href="/estimates" className="text-sm font-semibold text-brand">{t.seeAll}</Link>
            )}
          </div>
          {recent.length > 0 ? (
            <EstimateList estimates={recent} t={t} lang={lang} />
          ) : (
            <div className="card text-center">
              <p className="text-sm text-muted">{t.noEstimatesSub}</p>
            </div>
          )}
        </>
      )}

      {role !== "support" && !brandNew && (
        <Link href="/referrals" data-testid="home-refer" className="mt-4 flex items-center gap-3 rounded-2xl border border-amber-300 bg-accent-light px-3.5 py-3 text-amber-900 active:bg-amber-100">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-white text-xl" aria-hidden="true">🎁</span>
          <span className="flex-1">
            <span className="block text-[15px] font-bold">{t.referLink}</span>
            <span className="block text-[13px]">{t.referHomeSub}</span>
          </span>
          <ChevronRightIcon className="h-4 w-4" />
        </Link>
      )}

      {!brandNew && <Link href="/plan" className="card mt-4 mb-4 flex items-center gap-3 active:bg-gray-50">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-brand-light text-xl" aria-hidden="true">🧰</span>
        <div className="flex-1">
          <p className="font-semibold">{t.moreTools}</p>
          <p className="text-sm text-muted">{t.moreToolsSub}</p>
        </div>
        <ChevronRightIcon className="h-5 w-5 text-gray-400" />
      </Link>}
      </div>
      {!phone && (
        <aside className="hidden lg:sticky lg:top-4 lg:block">
          <Suspense fallback={null}>
            <HomeSide t={t} lang={lang} showMoney={role !== "support"} />
          </Suspense>
        </aside>
      )}
    </main>
  );
}

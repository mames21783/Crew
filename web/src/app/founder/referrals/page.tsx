import Link from "next/link";
import { requireFounder } from "@/lib/founder";
import { phoneDigits, REFERRAL_PAID_MONTHS } from "@/lib/referral-rules";
import { linkReferral, saveReferralNote, setReferralStatus } from "../actions";
import { Notice, dateTime, usd } from "../ui";

type Referral = {
  id: string;
  referrer_business_id: string;
  source: string;
  friend_name: string;
  friend_business: string;
  friend_phone: string;
  friend_email: string;
  friend_trade: string;
  note: string;
  status: string;
  referred_business_id: string | null;
  paid_months: number;
  plan_price_cents: number;
  counted_at: string | null;
  founder_note: string;
  created_at: string;
  referrer: { name: string; owner_name: string; owner_language: string } | null;
  referred: { name: string } | null;
};

const TABS = [
  { key: "new", label: "New" },
  { key: "contacted", label: "Contacted" },
  { key: "joined", label: "Joined" },
  { key: "counted", label: "Counted" },
  { key: "closed", label: "Closed" },
];

export default async function ReferralsPage({ searchParams }: PageProps<"/founder/referrals">) {
  const { db } = await requireFounder();
  if (!db) return null;
  const { status: raw } = await searchParams;
  const status = TABS.some((t) => t.key === raw) ? (raw as string) : "new";
  const [{ data, error }, { data: credits }, { data: businesses }] = await Promise.all([
    db
      .from("referrals")
      .select(
        "id, referrer_business_id, source, friend_name, friend_business, friend_phone, friend_email, friend_trade, note, status, referred_business_id, paid_months, plan_price_cents, counted_at, founder_note, created_at, referrer:businesses!referrals_referrer_business_id_fkey (name, owner_name, owner_language), referred:businesses!referrals_referred_business_id_fkey (name)",
      )
      .eq("status", status)
      .order("created_at", { ascending: status === "new" })
      .limit(300),
    db.from("referral_credits").select("amount_cents, applied_at"),
    status === "new" || status === "contacted"
      ? db.from("businesses").select("id, name").order("created_at", { ascending: false }).limit(300)
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ]);
  const referrals = (data ?? []) as unknown as Referral[];
  const earned = (credits ?? []).reduce((s, c) => s + Number(c.amount_cents), 0);
  const waiting = (credits ?? []).filter((c) => !c.applied_at).reduce((s, c) => s + Number(c.amount_cents), 0);

  return (
    <main className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <Link key={t.key} href={`/founder/referrals?status=${t.key}`}
            className={`rounded-full px-3 py-1 text-sm font-semibold ${t.key === status ? "bg-ink text-white" : "bg-white text-ink"}`}>
            {t.label}
          </Link>
        ))}
      </div>
      {error && <Notice>Referrals appear after you run 0019_referrals.sql in Supabase.</Notice>}
      <p className="text-xs text-muted">
        Owners refer friends from Settings → Refer a friend. Reach out, then mark them Contacted. When the friend signs up with the same
        phone or email (or a share link) they move to Joined on their own. After {REFERRAL_PAID_MONTHS} paid months they count and the
        owner&apos;s credit goes on their Stripe bill. Credit given so far: <b>{usd(earned)}</b>
        {waiting > 0 && <> ({usd(waiting)} waiting until those owners pay for a plan)</>}.
      </p>
      {referrals.length === 0 ? (
        <p className="card text-sm text-muted">Nothing here.</p>
      ) : (
        <ul className="space-y-3">
          {referrals.map((r) => {
            const digits = phoneDigits(r.friend_phone);
            return (
              <li key={r.id} className="card space-y-2" data-testid="founder-referral">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-bold">{r.friend_name || r.friend_business}</span>
                  {r.friend_business && r.friend_name && <span className="text-sm">· {r.friend_business}</span>}
                  {r.friend_trade && <span className="text-xs text-muted">· {r.friend_trade}</span>}
                </div>
                <p className="text-sm">
                  {r.friend_phone && (
                    <>
                      <a href={`tel:${r.friend_phone}`} className="font-semibold text-brand">{r.friend_phone}</a>
                      {digits.length === 10 && (
                        <> · <a href={`https://wa.me/1${digits}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand">WhatsApp</a></>
                      )}
                    </>
                  )}
                  {r.friend_email && <> {r.friend_phone && "· "}<a href={`mailto:${r.friend_email}`} className="text-brand">{r.friend_email}</a></>}
                </p>
                <p className="text-xs text-muted">
                  Referred by{" "}
                  <Link href={`/founder/owners/${r.referrer_business_id}`} className="font-semibold text-brand">{r.referrer?.name ?? "Deleted business"}</Link>
                  {r.referrer?.owner_name && <> ({r.referrer.owner_name}, speaks {r.referrer.owner_language === "en" ? "English" : "Spanish"})</>}
                  {" "}· {r.source === "link" ? "share link" : "form"} · {dateTime(r.created_at)}
                </p>
                {r.note && <p className="rounded-lg bg-gray-50 p-2.5 text-sm whitespace-pre-wrap">{r.note}</p>}
                {r.referred_business_id && (
                  <p className="text-sm">
                    Signed up as{" "}
                    <Link href={`/founder/owners/${r.referred_business_id}`} className="font-semibold text-brand">{r.referred?.name ?? "business"}</Link>
                    {" "}· paid {r.paid_months} of {REFERRAL_PAID_MONTHS} months
                    {r.plan_price_cents > 0 && <> · plan {usd(r.plan_price_cents)}/mo</>}
                    {r.counted_at && <> · counted {dateTime(r.counted_at)}</>}
                  </p>
                )}
                <form action={saveReferralNote} className="space-y-2">
                  <input type="hidden" name="$id" value={r.id} />
                  <textarea name="founder_note" rows={2} maxLength={2000} defaultValue={r.founder_note} className="f-input" placeholder="Your notes (only you see these)" />
                  <button className="f-btn-light">Save note</button>
                </form>
                <div className="flex flex-wrap gap-2">
                  {r.status === "new" && <StatusButton id={r.id} status="contacted" label="Mark contacted" />}
                  {r.status === "closed" && !r.referred_business_id && <StatusButton id={r.id} status="new" label="Reopen" />}
                  {(r.status === "new" || r.status === "contacted") && <StatusButton id={r.id} status="closed" label="Close (not joining)" />}
                </div>
                {!r.referred_business_id && (r.status === "new" || r.status === "contacted") && (businesses ?? []).length > 0 && (
                  <form action={linkReferral} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="$id" value={r.id} />
                    <select name="business_id" required className="f-input w-auto max-w-xs" defaultValue="">
                      <option value="" disabled>Signed up under another name…</option>
                      {(businesses ?? [])
                        .filter((b) => b.id !== r.referrer_business_id)
                        .map((b) => (
                          <option key={b.id} value={b.id}>{b.name}</option>
                        ))}
                    </select>
                    <button className="f-btn-light">Link</button>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

function StatusButton({ id, status, label }: { id: string; status: string; label: string }) {
  return (
    <form action={setReferralStatus}>
      <input type="hidden" name="$id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button className="f-btn-light">{label}</button>
    </form>
  );
}

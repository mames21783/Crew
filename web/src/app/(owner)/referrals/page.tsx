import { SupportLocked } from "../SupportLocked";
import { readDb, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import { formatMoney } from "@/lib/money";
import { siteOrigin } from "@/lib/origin";
import { ensureReferralCode } from "@/lib/referrals";
import { nextReward, totalCreditCents } from "@/lib/referral-rules";
import { PLANS, planName } from "@/config/plans";
import { referFriend } from "./actions";
import { ShareLink } from "./ShareLink";
import { SendButton } from "./SendButton";

type Referral = { id: string; friend_name: string; friend_business: string; status: string; created_at: string };

export default async function ReferralsPage({ searchParams }: PageProps<"/referrals">) {
  const { business, role } = await requireBusiness();
  if (role === "support") return <SupportLocked what="Referrals" />;
  const { t, lang } = await getT();
  const { sent } = await searchParams;
  const supabase = await readDb();
  const [{ data, error }, { data: credits }, code, origin] = await Promise.all([
    supabase
      .from("referrals")
      .select("id, friend_name, friend_business, status, created_at")
      .eq("referrer_business_id", business.id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("referral_credits").select("amount_cents, applied_at").eq("business_id", business.id),
    ensureReferralCode(business.id),
    siteOrigin(),
  ]);
  const ready = !error;
  const referrals = (data ?? []) as Referral[];
  const counted = referrals.filter((r) => r.status === "counted").length;
  // Sent but not counting yet: waiting to join, or joined and not yet 3 paid months.
  const pending = referrals.filter((r) => r.status === "new" || r.status === "contacted" || r.status === "joined").length;
  const earned = (credits ?? []).reduce((sum, c) => sum + Number(c.amount_cents), 0);
  const waiting = (credits ?? []).some((c) => !c.applied_at && Number(c.amount_cents) > 0);
  const next = nextReward(counted);
  const wholeMoney = (cents: number) => formatMoney(cents, lang).replace(/\.00$/, "");
  const link = code ? `${origin}/r/${code}` : "";
  const statusLabel: Record<string, string> = {
    new: t.referStatusNew,
    contacted: t.referStatusContacted,
    joined: t.referStatusJoined,
    counted: t.referStatusCounted,
    closed: t.referStatusClosed,
  };
  const notice =
    sent === "1" ? { ok: true, text: t.referSent }
    : sent === "already" ? { ok: true, text: t.referAlready }
    : sent === "missing" ? { ok: false, text: t.referNeedContact }
    : sent === "too-many" ? { ok: false, text: t.referTooMany }
    : sent === "demo" ? { ok: false, text: t.referDemoNote }
    : sent === "error" ? { ok: false, text: t.errorGeneric }
    : null;

  return (
    <main className="pb-6">
      <PageHeader title={t.referTitle} backHref="/settings?open=account" backLabel={t.back} />
      <div className="space-y-4 px-4">
        <section className="card space-y-2">
          <p className="text-sm text-gray-700">{t.referIntro}</p>
          <ul className="space-y-1 text-sm font-semibold">
            <li>🎁 {t.referTier1}</li>
            <li>🎁 {t.referTier3}</li>
            <li>🎁 {t.referTier5}</li>
            <li>➕ {t.referTierMore}</li>
          </ul>
          <h2 className="pt-1 text-sm font-bold">{t.referHowTitle}</h2>
          <p className="text-sm text-gray-700" data-testid="referral-example">
            {t.referHowCredit
              .replace("{price}", wholeMoney(PLANS.solo.priceCents))
              .replace("{plan}", planName("solo", lang))
              .replace("{total}", wholeMoney(totalCreditCents([PLANS.solo.priceCents])))}
          </p>
          <p className="text-sm text-gray-700">{t.referHowMixed}</p>
        </section>

        {!ready ? (
          <p className="card text-sm text-muted">{t.referNotReady}</p>
        ) : (
          <>
            {(counted > 0 || earned > 0 || pending > 0) && (
              <section className="card space-y-1" data-testid="referral-progress">
                {(counted > 0 || earned > 0) && <p className="font-bold">{counted === 1 ? t.referCountedOne : t.referCounted.replace("{n}", String(counted))}</p>}
                {pending > 0 && (
                  <p className="text-sm" data-testid="referral-pending">
                    <span className="font-bold">⏳ {pending === 1 ? t.referPendingOne : t.referPending.replace("{n}", String(pending))}</span>{" "}
                    <span className="text-muted">{t.referPendingWhy}</span>
                  </p>
                )}
                {earned > 0 && <p className="text-sm font-semibold text-brand-dark">{t.referEarned.replace("{amount}", formatMoney(earned, lang))}</p>}
                {waiting && <p className="text-xs text-muted">{t.referEarnedWaiting}</p>}
                {counted > 0 && (
                  <p className="text-sm text-gray-700">
                    {counted >= 5 ? t.referNextMore
                      : (next.more === 1 ? t.referNextOne : t.referNext).replace("{more}", String(next.more)).replace("{months}", String(next.months))}
                  </p>
                )}
              </section>
            )}

            <form action={referFriend} className="card space-y-3">
              <h2 className="font-bold">{t.referFormTitle}</h2>
              <label className="block">
                <span className="field-label">{t.referFriendName}</span>
                <input name="friend_name" required maxLength={120} className="field-input" autoComplete="off" />
              </label>
              <label className="block">
                <span className="field-label">{t.referFriendPhone}</span>
                <input name="friend_phone" type="tel" inputMode="tel" maxLength={40} className="field-input" autoComplete="off" />
              </label>
              <label className="block">
                <span className="field-label">{t.referFriendBusiness}</span>
                <input name="friend_business" maxLength={120} className="field-input" autoComplete="off" />
              </label>
              <label className="block">
                <span className="field-label">{t.referFriendTrade}</span>
                <input name="friend_trade" maxLength={60} className="field-input" autoComplete="off" />
              </label>
              <label className="block">
                <span className="field-label">{t.referFriendEmail}</span>
                <input name="friend_email" type="email" maxLength={200} className="field-input" autoComplete="off" />
              </label>
              <label className="block">
                <span className="field-label">{t.referNote}</span>
                <textarea name="note" rows={2} maxLength={1000} className="field-input" />
              </label>
              <p className="text-xs text-muted">{t.referConsent}</p>
              <SendButton label={t.referSend} sending={t.referSending} />
              {notice && (
                <p role={notice.ok ? "status" : "alert"} className={`text-sm font-medium ${notice.ok ? "text-brand-dark" : "text-red-700"}`}>
                  {notice.ok ? "✓ " : ""}{notice.text}
                </p>
              )}
            </form>

            {link && (
              <section className="card">
                <h2 className="font-bold">{t.referShareTitle}</h2>
                <p className="mt-1 text-xs text-muted">{t.referShareHelp}</p>
                <ShareLink
                  link={link}
                  message={t.referShareMessage.replace("{link}", link)}
                  words={{ whatsapp: t.referShareWhatsApp, copy: t.referCopy, copied: t.referCopied }}
                />
              </section>
            )}

            <section>
              <h2 className="mb-2 text-xs font-semibold tracking-wide text-gray-500 uppercase">{t.referYours}</h2>
              {referrals.length === 0 ? (
                <p className="text-center text-sm text-muted">{t.referNone}</p>
              ) : (
                <ul className="card divide-y divide-line p-0">
                  {referrals.map((r) => (
                    <li key={r.id} className="space-y-1 px-4 py-3">
                      <p className="font-semibold">
                        {r.friend_name || r.friend_business}
                        {r.friend_business && r.friend_name && <span className="font-normal text-muted"> · {r.friend_business}</span>}
                      </p>
                      <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-bold ${r.status === "counted" ? "bg-brand-light text-brand-dark" : r.status === "closed" ? "bg-gray-100 text-gray-600" : "bg-amber-100 text-amber-900"}`}>
                        {statusLabel[r.status] ?? r.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

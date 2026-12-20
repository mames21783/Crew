import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import { formatDay } from "@/lib/dates";
import { aiLimitReached } from "@/lib/demo-server";
import { getConnection, GoogleError, listLocations, listReviews, tokenFor, type GoogleLocation } from "@/lib/google";
import { demoReviews, reviewsVisible } from "@/lib/google-reviews";
import type { Review } from "@/lib/google-reviews-rules";
import { translateReviews, type ReviewText } from "@/lib/reviews-ai";
import { reviewWords } from "@/lib/reviews-words";
import { disconnectGoogle, pickLocation, type ReplyProblem } from "./actions";
import { ReplyBox } from "./ReplyBox";

function Stars({ n, label }: { n: number; label: string }) {
  return (
    <span aria-label={label} className="text-amber-500">
      {"★".repeat(n)}<span className="text-gray-300">{"★".repeat(Math.max(0, 5 - n))}</span>
    </span>
  );
}

export default async function ReviewsPage({ searchParams }: PageProps<"/reviews">) {
  const { business, role } = await requireBusiness();
  const { visible, demo } = await reviewsVisible();
  if (!visible) notFound();
  const { t, lang } = await getT();
  const w = reviewWords[lang];
  const { e, ok } = await searchParams;
  const canAct = role === "owner" || role === "office";

  const errors: Record<ReplyProblem, string> = {
    not_approved: w.errNotApproved, reconnect: w.errReconnect, no_profile: w.errNoProfile, busy: w.errBusy,
    other: w.errOther, support: w.errSupport, empty: w.errEmpty, translate: w.errTranslate, hidden: w.errOther,
  };
  const topError = typeof e === "string" ? (e === "cancelled" ? w.errCancelled : errors[e as ReplyProblem] ?? w.errOther) : "";

  let reviews: { review: Review; text: ReviewText | null }[] = [];
  let connection: Awaited<ReturnType<typeof getConnection>> = null;
  let locations: GoogleLocation[] = [];
  let problem = "";

  if (demo) {
    reviews = demoReviews().map((d) => ({ review: d.review, text: { lang: d.lang, text: lang === "es" ? d.es : d.review.comment } }));
  } else {
    connection = await getConnection(business.id);
    try {
      if (connection && !connection.location) locations = await listLocations(await tokenFor(connection));
      else if (connection) {
        const list = await listReviews(connection);
        const texts = (await aiLimitReached(business.id))
          ? list.map(() => null)
          : await translateReviews(business.id, list.map((r) => ({ key: r.name + r.createdAt, text: r.comment })), lang);
        reviews = list.map((review, i) => ({ review, text: texts[i] }));
      }
    } catch (err) {
      console.error("reviews page", err instanceof Error ? err.message : err);
      problem = errors[err instanceof GoogleError ? err.problem : "other"];
    }
  }

  const waiting = reviews.filter((r) => !r.review.reply);
  const answered = reviews.filter((r) => r.review.reply);
  const card = ({ review, text }: { review: Review; text: ReviewText | null }) => {
    const translated = text && text.text && text.text !== review.comment;
    return (
      <li key={review.name} className="card" data-testid="review">
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate font-semibold">{review.author}</span>
          {review.createdAt && <span className="text-xs text-muted">{formatDay(review.createdAt, lang)}</span>}
        </div>
        {review.stars > 0 && <Stars n={review.stars} label={w.stars.replace("{n}", String(review.stars))} />}
        {review.comment && <p className="mt-1 text-sm whitespace-pre-wrap" data-testid="review-text">{translated ? text.text : review.comment}</p>}
        {translated && (
          <details className="mt-1 text-xs text-muted">
            <summary className="cursor-pointer">{w.showOriginal}</summary>
            <p className="mt-1 whitespace-pre-wrap">{review.comment}</p>
          </details>
        )}
        {review.reply && (
          <div className="mt-3 rounded-xl bg-gray-50 px-3 py-2 text-sm">
            <p className="text-xs font-semibold text-muted">{w.yourReply}</p>
            <p className="whitespace-pre-wrap">{review.reply.comment}</p>
            {review.reply.state === "PENDING" && <p className="mt-1 text-xs text-amber-700">{w.pending}</p>}
            {review.reply.state === "REJECTED" && <p className="mt-1 text-xs text-red-700">{w.rejected}</p>}
          </div>
        )}
        {canAct && (
          <ReplyBox reviewName={review.name} reviewLang={text?.lang || "en"} ownerLang={lang}
            hasReply={Boolean(review.reply) && review.reply?.state !== "REJECTED"} w={w} errors={errors} />
        )}
      </li>
    );
  };

  return (
    <main className="pb-6">
      <PageHeader title={`⭐ ${w.title}`} backHref="/settings" backLabel={t.back} />
      <div className="space-y-4 px-4">
        <p className="text-sm text-gray-700">{w.intro}</p>
        {ok === "connected" && <p role="status" className="rounded-xl bg-brand-light px-4 py-3 text-sm font-medium text-brand-dark">✓ {w.connected}</p>}
        {ok === "disconnected" && <p role="status" className="rounded-xl bg-brand-light px-4 py-3 text-sm font-medium text-brand-dark">✓ {w.disconnected}</p>}
        {(topError || problem) && <p role="alert" data-testid="reviews-problem" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{problem || topError}</p>}
        {demo && <p className="text-xs text-muted">{w.demoNote}</p>}

        {!demo && !connection && (
          <section className="card" data-testid="google-connect-card">
            <h2 className="font-bold">{w.connectTitle}</h2>
            <p className="mt-1 text-sm text-gray-700">{w.connectBody}</p>
            {canAct
              ? <a href="/api/google/connect" data-testid="google-connect" className="btn-primary mt-3 block w-full text-center">{w.connectBtn}</a>
              : <p className="mt-2 text-sm text-muted">{w.errSupport}</p>}
          </section>
        )}

        {locations.length > 0 && (
          <section className="card" data-testid="google-pick">
            <h2 className="font-bold">{w.pickTitle}</h2>
            <p className="mt-1 text-sm text-gray-700">{w.pickBody}</p>
            <ul className="mt-3 divide-y divide-line">
              {locations.map((l) => (
                <li key={l.name}>
                  <form action={pickLocation} className="flex items-center gap-3 py-2">
                    <input type="hidden" name="location" value={l.name} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{l.title || l.name}</span>
                      {l.address && <span className="block truncate text-xs text-muted">{l.address}</span>}
                    </span>
                    {canAct && <button className="btn-secondary">{w.pickBtn}</button>}
                  </form>
                </li>
              ))}
            </ul>
          </section>
        )}

        {(demo || connection?.location) && !problem && (
          reviews.length === 0 ? (
            <section className="card text-sm text-gray-700">
              <p>{w.noReviews}</p>
              <Link href="/settings/reminders" className="mt-2 inline-block font-semibold text-brand">{w.askLink}</Link>
            </section>
          ) : (
            <>
              {waiting.length > 0 && <h2 className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{w.waiting} ({waiting.length})</h2>}
              <ul className="space-y-3" data-testid="reviews-waiting">{waiting.map(card)}</ul>
              {answered.length > 0 && <h2 className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{w.answered} ({answered.length})</h2>}
              <ul className="space-y-3">{answered.map(card)}</ul>
            </>
          )
        )}

        {connection && (
          <form action={disconnectGoogle} className="card text-sm">
            {connection.title && <p className="text-gray-700">{w.connectedTo} <span className="font-semibold">{connection.title}</span></p>}
            {canAct && <button data-testid="google-disconnect" className="mt-2 font-semibold text-red-700">{w.disconnect}</button>}
            <p className="mt-1 text-xs text-muted">{w.disconnectNote}</p>
          </form>
        )}
      </div>
    </main>
  );
}

// Pure helpers for Google reviews (no network, no secrets), so they can be tested.
// Google has two shapes for the same review: the newer Reviews API (v1alpha,
// businessprofilereviews.googleapis.com) and the older v4 API
// (mybusiness.googleapis.com). Cuadrix reads both and keeps one shape.

export type Review = {
  /** "locations/123/reviews/abc": what a reply is posted to. */
  name: string;
  author: string;
  photo: string;
  stars: number;
  comment: string;
  createdAt: string;
  reply: { comment: string; updatedAt: string; state: string } | null;
};

const STAR_WORDS: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };

/** 1-5 from either 4 (number, v1alpha) or "FOUR" (v4). 0 when Google didn't say. */
export function starsOf(raw: unknown): number {
  if (typeof raw === "number" && Number.isInteger(raw) && raw >= 1 && raw <= 5) return raw;
  if (typeof raw === "string") return STAR_WORDS[raw.toUpperCase()] ?? 0;
  return 0;
}

/** "accounts/1/locations/2/reviews/x" (v4) or "locations/2/reviews/x" → "locations/2/reviews/x". */
export function shortReviewName(name: string): string {
  const m = /(?:^|\/)(locations\/[0-9]+\/reviews\/[A-Za-z0-9_\-]+)$/.exec(name);
  return m ? m[1] : "";
}

/** True for a review name Cuadrix will post to (stops a typed-in path from reaching Google). */
export function isReviewName(name: string): boolean {
  return /^locations\/[0-9]+\/reviews\/[A-Za-z0-9_\-]{1,200}$/.test(name);
}

// Google adds "(Translated by Google)" and "(Original)" blocks to some comments.
// Keep only the reviewer's own words.
export function originalComment(comment: string): string {
  const text = comment.trim();
  const orig = /\(Original\)\s*\n([\s\S]*)$/.exec(text);
  if (orig) return orig[1].trim();
  return text.replace(/\n*\(Translated by Google\)[\s\S]*$/, "").trim();
}

type Raw = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");

/** One review from either API, or null if it's not usable. */
export function normalizeReview(raw: Raw): Review | null {
  const name = shortReviewName(str(raw.name));
  if (!name) return null;
  const reviewer = (raw.reviewer ?? {}) as Raw;
  const replyRaw = (raw.reviewReply ?? null) as Raw | null;
  const replyText = replyRaw ? str(replyRaw.comment).trim() : "";
  return {
    name,
    author: str(reviewer.displayName).trim() || "Google",
    photo: str(reviewer.profilePhotoUri) || str(reviewer.profilePhotoUrl),
    stars: starsOf(raw.starRating),
    comment: originalComment(str(raw.comment)),
    createdAt: str(raw.createTime),
    reply: replyText ? { comment: replyText, updatedAt: str(replyRaw?.updateTime), state: str(replyRaw?.state) } : null,
  };
}

/** Every usable review from a list answer, newest first. */
export function normalizeReviews(body: unknown): Review[] {
  const list = (body as Raw | null)?.reviews;
  if (!Array.isArray(list)) return [];
  return list
    .map((r) => normalizeReview(r as Raw))
    .filter((r): r is Review => r !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** "accounts/9/locations/2" or "locations/2" → "locations/2". */
export function shortLocationName(name: string): string {
  const m = /(?:^|\/)(locations\/[0-9]+)$/.exec(name);
  return m ? m[1] : "";
}

/** Google allows a reply up to 4096 bytes. Trim whole characters to fit. */
export function fitReply(text: string, maxBytes = 4096): string {
  let out = text.trim();
  while (new TextEncoder().encode(out).length > maxBytes) out = out.slice(0, -1);
  return out;
}

/** The language a reply goes out in: the reviewer's, when we know it; English otherwise. */
export function replyLanguage(reviewLang: string | undefined): string {
  const code = (reviewLang ?? "").trim().toLowerCase().slice(0, 2);
  return /^[a-z]{2}$/.test(code) ? code : "en";
}

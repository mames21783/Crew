// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { fitReply, isReviewName, normalizeReviews, originalComment, replyLanguage, shortLocationName, starsOf } from "./google-reviews-rules.ts";

test("stars from both Google APIs", () => {
  assert.equal(starsOf(4), 4);
  assert.equal(starsOf("FIVE"), 5);
  assert.equal(starsOf("STAR_RATING_UNSPECIFIED"), 0);
  assert.equal(starsOf(9), 0);
});

test("v4 and v1alpha reviews come out the same, newest first", () => {
  const list = normalizeReviews({ reviews: [
    { name: "accounts/1/locations/22/reviews/aa", starRating: "THREE", comment: "ok", createTime: "2026-01-01T00:00:00Z",
      reviewer: { displayName: "Ann", profilePhotoUrl: "p" } },
    { name: "locations/22/reviews/bb", starRating: 5, comment: "great", createTime: "2026-02-01T00:00:00Z",
      reviewer: { displayName: "Bo" }, reviewReply: { comment: "Thanks!", updateTime: "x", state: "APPROVED" } },
    { name: "garbage" },
  ] });
  assert.equal(list.length, 2);
  assert.equal(list[0].name, "locations/22/reviews/bb");
  assert.deepEqual(list[0].reply, { comment: "Thanks!", updatedAt: "x", state: "APPROVED" });
  assert.equal(list[1].name, "locations/22/reviews/aa");
  assert.equal(list[1].stars, 3);
  assert.equal(list[1].photo, "p");
});

test("Google's own translation blocks are dropped", () => {
  assert.equal(originalComment("Great job\n\n(Translated by Google)\nGran trabajo"), "Great job");
  assert.equal(originalComment("(Translated by Google) Great job\n\n(Original)\nGran trabajo"), "Gran trabajo");
});

test("only real review names are posted to", () => {
  assert.ok(isReviewName("locations/22/reviews/AbC_-1"));
  assert.ok(!isReviewName("locations/22/reviews/../../x"));
  assert.ok(!isReviewName("accounts/1/locations/22/reviews/a"));
  assert.equal(shortLocationName("accounts/1/locations/22"), "locations/22");
});

test("replies fit Google's 4096-byte limit and default to English", () => {
  assert.ok(new TextEncoder().encode(fitReply("ñ".repeat(3000))).length <= 4096);
  assert.equal(replyLanguage("PT-br"), "pt");
  assert.equal(replyLanguage(""), "en");
});

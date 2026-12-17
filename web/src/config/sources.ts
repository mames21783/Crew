// Where a customer came from, so owners can see which ads and referrals bring in work.
export const CUSTOMER_SOURCES = ["referral", "repeat", "facebook", "google", "nextdoor", "sign", "other"] as const;
export type CustomerSource = "" | (typeof CUSTOMER_SOURCES)[number];

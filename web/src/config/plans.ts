// Cuadrix's monthly plans (Solo $39 / Cuadrilla $99 / Empresa $199, Michael
// chose Dec 22 2026; v2 was $29 / $79 / $159, v1 was $29 / $69 / $139). One all-inclusive price,
// no hidden fees. The first 1,000 paying owners ("founding members") keep
// their price for 3 years, then increases are capped at 3% a year with notice.
// Everyone else keeps their price for 2 years, then increases are capped at 5%
// a year with notice (Michael, Dec 20 2026: no lifetime price).
//
// To raise a list price later: change priceCents here AND bump PRICE_VERSION.
// Owners who already pay stay on their old Stripe price automatically.

export type PaidPlan = "solo" | "cuadrilla" | "empresa";
export type PlanKey = "pilot" | PaidPlan;

/** Bump when list prices change, so new sign-ups get a new Stripe price. */
export const PRICE_VERSION = 3;

export const PLANS: Record<PaidPlan, { priceCents: number; es: string; en: string; forEs: string; forEn: string; users: number }> = {
  solo: {
    priceCents: 3900,
    es: "Solo",
    en: "Solo",
    forEs: "Para el dueño que trabaja solo",
    forEn: "For an owner working alone",
    users: 1,
  },
  cuadrilla: {
    priceCents: 9900,
    es: "Cuadrilla",
    en: "Crew",
    forEs: "Para una cuadrilla de hasta 5 personas",
    forEn: "For a crew of up to 5 people",
    users: 5,
  },
  empresa: {
    priceCents: 19900,
    es: "Empresa",
    en: "Company",
    forEs: "Para varias cuadrillas, hasta 15 personas",
    forEn: "For several crews, up to 15 people",
    users: 15,
  },
};

export const PAID_PLANS = Object.keys(PLANS) as PaidPlan[];

export function isPaidPlan(v: unknown): v is PaidPlan {
  return typeof v === "string" && v in PLANS;
}

export function planName(plan: PlanKey, lang: "es" | "en"): string {
  if (plan === "pilot") return lang === "es" ? "Piloto gratis" : "Free pilot";
  return PLANS[plan][lang];
}

/** Stripe statuses that mean the owner is paying and in good standing. */
export const GOOD_STATUSES = ["active", "trialing", "comped"];

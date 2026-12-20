import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { viewerIsFounder } from "@/lib/founder";
import { isDemoViewer } from "@/lib/demo-server";
import { googleConfigured } from "@/lib/google";
import type { Review } from "@/lib/google-reviews-rules";

/** The founder's switch (HQ → Settings). False until 0042 runs and Michael turns it on. */
export async function googleReviewsOpen(): Promise<boolean> {
  const db = adminClient();
  if (!db) return false;
  const { data, error } = await db.from("platform_settings").select("google_reviews_open").maybeSingle();
  if (error) return false;
  return Boolean(data?.google_reviews_open);
}

/**
 * Who sees "Google reviews": everyone once the switch is on; before that only the
 * founder (to test with Cuadrix's own profile). Demo logins see sample reviews and
 * real owners also need the Google keys.
 */
export async function reviewsVisible(): Promise<{ visible: boolean; demo: boolean }> {
  const [open, founder, demo] = await Promise.all([googleReviewsOpen(), viewerIsFounder(), isDemoViewer()]);
  if (!open && !founder) return { visible: false, demo };
  return { visible: demo || googleConfigured, demo };
}

const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 3600 * 1000).toISOString();

/** Sample reviews for demo logins, with their Spanish already written (no Claude cost). */
export function demoReviews(): { review: Review; lang: string; es: string }[] {
  return [
    {
      review: { name: "locations/1/reviews/demo1", author: "Jennifer M.", photo: "", stars: 5, createdAt: daysAgo(1), reply: null,
        comment: "Carlos and his crew painted our living room and hallway. On time, super clean, and the price was exactly what the estimate said. Highly recommend!" },
      lang: "en",
      es: "Carlos y su equipo pintaron nuestra sala y el pasillo. Puntuales, súper limpios, y el precio fue exactamente lo que decía el estimado. ¡Muy recomendados!",
    },
    {
      review: { name: "locations/1/reviews/demo2", author: "Robert K.", photo: "", stars: 3, createdAt: daysAgo(6), reply: null,
        comment: "Good work on the fence but they finished two days later than promised. Would have liked a heads-up." },
      lang: "en",
      es: "Buen trabajo en la cerca, pero terminaron dos días después de lo prometido. Me hubiera gustado que me avisaran.",
    },
    {
      review: { name: "locations/1/reviews/demo3", author: "María G.", photo: "", stars: 5, createdAt: daysAgo(20),
        reply: { comment: "¡Muchas gracias, María! Fue un gusto trabajar en su casa.", updatedAt: daysAgo(19), state: "APPROVED" },
        comment: "Excelente servicio, muy responsables. Los vuelvo a llamar para el patio." },
      lang: "es",
      es: "Excelente servicio, muy responsables. Los vuelvo a llamar para el patio.",
    },
  ];
}

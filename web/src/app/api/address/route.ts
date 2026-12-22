import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { clean } from "@/lib/env";
import { MIN_ADDRESS_QUERY, suggestionsFrom, type GeoapifyResult } from "@/lib/address";

// Address suggestions from Geoapify. The key stays on the server.
const apiKey = clean(process.env.GEOAPIFY_API_KEY, "GEOAPIFY_API_KEY");
const baseUrl = process.env.GEOAPIFY_BASE_URL || "https://api.geoapify.com/v1/geocode/autocomplete";

/** What the owner typed in, up to five full US addresses (with ZIP) out. */
export async function GET(request: NextRequest) {
  // Without a key the field is a plain text box, as before.
  if (!apiKey) return NextResponse.json({ suggestions: [] });
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return NextResponse.json({ suggestions: [] }, { status: 401 });

  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 200);
  if (q.length < MIN_ADDRESS_QUERY) return NextResponse.json({ suggestions: [] });

  const url = new URL(baseUrl);
  url.searchParams.set("text", q);
  url.searchParams.set("filter", "countrycode:us");
  // Rank addresses near the owner first, from the rough area Vercel sees (no location prompt).
  const lat = Number(request.headers.get("x-vercel-ip-latitude"));
  const lon = Number(request.headers.get("x-vercel-ip-longitude"));
  url.searchParams.set("bias", lat && lon ? `proximity:${lon},${lat}|countrycode:us` : "countrycode:us");
  url.searchParams.set("lang", "en");
  url.searchParams.set("limit", "8");
  url.searchParams.set("format", "json");
  url.searchParams.set("apiKey", apiKey);
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000), cache: "no-store" });
    if (!res.ok) {
      console.error("Geoapify failed", res.status);
      return NextResponse.json({ suggestions: [] });
    }
    const body = (await res.json()) as { results?: GeoapifyResult[] };
    return NextResponse.json({ suggestions: suggestionsFrom(body.results ?? [], q) });
  } catch {
    return NextResponse.json({ suggestions: [] });
  }
}

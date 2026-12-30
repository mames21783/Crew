/**
 * Address suggestions while the owner types (Geoapify autocomplete).
 * Only the pure helpers live here so they can be tested; the call to
 * Geoapify is in app/api/address/route.ts, with the key kept on the server.
 */

/** One raw result from Geoapify (format=json). */
export type GeoapifyResult = {
  housenumber?: string;
  street?: string;
  city?: string;
  town?: string;
  village?: string;
  hamlet?: string;
  suburb?: string;
  county?: string;
  state_code?: string;
  postcode?: string;
  country_code?: string;
  formatted?: string;
  result_type?: string;
};

/** Shortest text that is worth asking about. */
export const MIN_ADDRESS_QUERY = 4;

/**
 * "25 Midland Ave, Yonkers, NY 10704". The ZIP always goes last, so the
 * sales-tax suggestion (last 5-digit number in the address) finds it.
 * `typed` is what the owner wrote: when the result only knows the street,
 * their house number is kept.
 */
export function formatSuggestion(r: GeoapifyResult, typed: string): string | null {
  if (r.country_code && r.country_code.toLowerCase() !== "us") return null;
  if (!r.street || !r.postcode) return null;
  const zip = r.postcode.match(/\d{5}/)?.[0];
  if (!zip) return null;
  let number = r.housenumber?.trim() ?? "";
  if (!number) number = typed.trim().match(/^(\d+[A-Za-z]?(?:-\d+)?)\s/)?.[1] ?? "";
  // Geoapify often names New York places "City of Yonkers", "Village of Tuckahoe": keep just the name.
  const city = (r.city || r.town || r.village || r.hamlet || r.suburb || "").replace(/^(City|Town|Village|Borough|Hamlet) of /i, "");
  const line1 = [number, r.street].filter(Boolean).join(" ");
  const stateZip = [r.state_code?.toUpperCase(), zip].filter(Boolean).join(" ");
  return [line1, city, stateZip].filter(Boolean).join(", ");
}

const HAS_ZIP = /\b\d{5}(-\d{4})?$/;

/** True when an address has been started but doesn't end in its ZIP. */
export function needsZip(address: string): boolean {
  return Boolean(address.trim()) && !HAS_ZIP.test(address.trim());
}

/**
 * Where a job is: its own address, or the customer's saved one when the job has none or
 * only has the first part of it ("25 Midland Ave", which is all an iPhone fills in).
 */
export function jobAddress(own: string, saved: string): string {
  const a = own.trim();
  const full = saved.trim();
  if (!a || full.toLowerCase().startsWith(`${a.toLowerCase()},`)) return full;
  return a;
}

const words = (text: string) => text.toLowerCase().split(/[\s,.]+/).filter(Boolean);

/**
 * An iPhone filling in a contact also puts the street in the big Notes box. Notes that are only
 * this same address say nothing, so they're left out; anything else the owner wrote stays.
 * "Ave" and "Avenue" are the same street: the last word only has to start alike.
 */
export function notesWithoutAddress(notes: string, address: string): string {
  const [line, ...rest] = notes.trim().split(/[\n,]/);
  const street = words(line);
  const own = words(address.split(",")[0]);
  if (street.length < 2 || !/^\d/.test(street[0]) || street.length !== own.length) return notes;
  const last = street.length - 1;
  const same = street.every((w, i) => (i === last && i > 1 ? w[0] === own[i][0] : w === own[i]));
  const all = new Set(words(address));
  return same && words(rest.join(" ")).every((w) => all.has(w)) ? "" : notes;
}

/** Up to `limit` distinct, formatted suggestions. */
export function suggestionsFrom(results: GeoapifyResult[], typed: string, limit = 5): string[] {
  const out: string[] = [];
  for (const r of results) {
    const s = formatSuggestion(r, typed);
    if (s && !out.includes(s)) out.push(s);
    if (out.length >= limit) break;
  }
  return out;
}

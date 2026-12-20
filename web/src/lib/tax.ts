import { NY_COUNTY_ZIPS, ZIP3_STATE } from "./tax-zips.ts";

/**
 * Sales tax suggestion from a job address. Only a suggestion: the owner
 * always sees the number and can change it.
 *
 * New York: combined state + local rate by county (NYS Publication 718,
 * rates effective March 1, 2025). Other states: the state rate, and a note
 * when local taxes can add more.
 */

/** Combined New York rate (percent) by county. The five NYC boroughs are 8.875. */
const NY_COUNTY_RATE: Record<string, number> = {
  Albany: 8, Allegany: 8.5, Bronx: 8.875, Broome: 8, Cattaraugus: 8, Cayuga: 8, Chautauqua: 8,
  Chemung: 8, Chenango: 8, Clinton: 8, Columbia: 8, Cortland: 8, Delaware: 8, Dutchess: 8.125,
  Erie: 8.75, Essex: 8, Franklin: 8, Fulton: 8, Genesee: 8, Greene: 8, Hamilton: 8, Herkimer: 8.25,
  Jefferson: 8, Kings: 8.875, Lewis: 8, Livingston: 8, Madison: 8, Monroe: 8, Montgomery: 8,
  Nassau: 8.625, "New York": 8.875, Niagara: 8, Oneida: 8.75, Onondaga: 8, Ontario: 7.5,
  Orange: 8.125, Orleans: 8, Oswego: 8, Otsego: 8, Putnam: 8.375, Queens: 8.875, Rensselaer: 8,
  Richmond: 8.875, Rockland: 8.375, Saratoga: 7, Schenectady: 8, Schoharie: 8, Schuyler: 8,
  Seneca: 8, "St. Lawrence": 8, Steuben: 8, Suffolk: 8.75, Sullivan: 8, Tioga: 8, Tompkins: 8,
  Ulster: 8, Warren: 7, Washington: 7, Wayne: 8, Westchester: 8.375, Wyoming: 8, Yates: 8,
};

const NYC = new Set(["Bronx", "Kings", "New York", "Queens", "Richmond"]);
/** Yonkers has its own rate inside Westchester. */
const YONKERS = new Set(["10701", "10702", "10703", "10704", "10705", "10710"]);

/** State rate (percent), as of July 2026 (Tax Foundation). */
const STATE_RATE: Record<string, number> = {
  AL: 4, AK: 0, AZ: 5.6, AR: 6.5, CA: 7.25, CO: 2.9, CT: 6.35, DE: 0, DC: 6, FL: 6, GA: 4, HI: 4,
  ID: 6, IL: 6.25, IN: 7, IA: 6, KS: 6.5, KY: 6, LA: 5, ME: 5.5, MD: 6, MA: 6.25, MI: 6, MN: 6.875,
  MS: 7, MO: 4.225, MT: 0, NE: 5.5, NV: 6.85, NH: 0, NJ: 6.625, NM: 4.875, NY: 4, NC: 4.75, ND: 5,
  OH: 5.75, OK: 4.5, OR: 0, PA: 6, RI: 7, SC: 6, SD: 4.2, TN: 7, TX: 6.25, UT: 6.1, VT: 6, VA: 5.3,
  WA: 6.5, WV: 6, WI: 5, WY: 4,
};
/** States with no local sales tax on top, so the state rate is the whole rate. */
const STATE_ONLY = new Set(["CT", "DC", "DE", "IN", "KY", "ME", "MD", "MA", "MI", "MT", "NH", "NJ", "OR", "RI"]);

let zipCounty: Map<string, string> | null = null;
let zip3County: Map<string, string> | null = null;
function nyCounty(zip: string): string | null {
  if (!zipCounty) {
    zipCounty = new Map();
    const by3 = new Map<string, Set<string>>();
    for (const [county, zips] of Object.entries(NY_COUNTY_ZIPS)) {
      for (const z of zips.split(" ")) {
        zipCounty.set(z, county);
        const set = by3.get(z.slice(0, 3)) ?? new Set();
        set.add(county);
        by3.set(z.slice(0, 3), set);
      }
    }
    // A ZIP not in the list: use its first three digits, only when they all point to one county.
    zip3County = new Map([...by3].filter(([, s]) => s.size === 1).map(([k, s]) => [k, [...s][0]]));
  }
  return zipCounty.get(zip) ?? zip3County!.get(zip.slice(0, 3)) ?? null;
}

export function stateOf(zip: string): string | null {
  const i = ZIP3_STATE.indexOf(zip.slice(0, 3));
  return i >= 0 && i % 6 === 0 ? ZIP3_STATE.slice(i + 3, i + 5) : null;
}

export type TaxHint = {
  /** Percent, e.g. 8.375. */
  rate: number;
  /** Where the rate is from, e.g. "Westchester, NY" or "Yonkers, NY" or "TX". */
  place: string;
  state: string;
  /** False when local taxes may add to a state-only rate. */
  complete: boolean;
};

/** The last 5-digit ZIP in an address. */
export function zipFromAddress(address: string): string | null {
  const all = address.match(/\b\d{5}(?=(?:-\d{4})?\b)/g);
  return all ? all[all.length - 1] : null;
}

export function taxForAddress(address: string | null | undefined): TaxHint | null {
  const zip = zipFromAddress(address ?? "");
  if (!zip) return null;
  const state = stateOf(zip);
  if (!state || STATE_RATE[state] === undefined) return null;
  if (state === "NY") {
    const county = nyCounty(zip);
    if (county) {
      if (YONKERS.has(zip)) return { rate: 8.875, place: "Yonkers, NY", state, complete: true };
      const place = NYC.has(county) ? "New York City" : county;
      return { rate: NY_COUNTY_RATE[county], place: `${place}, NY`, state, complete: true };
    }
  }
  return { rate: STATE_RATE[state], place: state, state, complete: STATE_ONLY.has(state) };
}

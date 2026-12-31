import type { Material, Pack, PriceBook, Settings, Values, PackResult } from "./types.ts";
import { makeInputs, priceOf } from "./types.ts";
export { fieldVisible } from "./types.ts";
import { cleaning } from "./cleaning.ts";
import { concrete } from "./concrete.ts";
import { drywall } from "./drywall.ts";
import { fencing } from "./fencing.ts";
import { landscaping } from "./landscaping.ts";
import { painting } from "./painting.ts";
import { roofing } from "./roofing.ts";
import { pavers } from "./pavers.ts";
import { flooring } from "./flooring.ts";
import { tile } from "./tile.ts";
import { decks } from "./decks.ts";
import { siding } from "./siding.ts";
import { gutters } from "./gutters.ts";
import { framing } from "./framing.ts";
import { moving } from "./moving.ts";
import { demolition } from "./demolition.ts";
import { junkRemoval } from "./junk_removal.ts";
import { pressureWashing } from "./pressure_washing.ts";
import { treeService } from "./tree_service.ts";
import { masonry } from "./masonry.ts";
import { insulation } from "./insulation.ts";
import { windowsDoors } from "./windows_doors.ts";
import { plumbing } from "./plumbing.ts";
import { electrical } from "./electrical.ts";
import { hvac } from "./hvac.ts";
import { pools } from "./pools.ts";
import { irrigation } from "./irrigation.ts";
import { handyman } from "./handyman.ts";

export type { Field, Material, Pack, PackResult, PriceBook, Settings, TakeoffLine, Values, Words } from "./types.ts";

/** Every trade pack, most common first; screens list them with packsFor. Add new trades here. */
export const PACKS: Pack[] = [landscaping, cleaning, painting, concrete, drywall, roofing, fencing, pavers, flooring, tile, decks, siding, gutters,
  framing, moving, demolition, junkRemoval, pressureWashing, treeService, masonry, insulation, windowsDoors,
  plumbing, electrical, hvac, pools, irrigation, handyman];

/** The owner's own calculators, main trade first, and the rest from A to Z in the language on screen. */
export function packsFor(trades: readonly string[], lang: "es" | "en"): { own: Pack[]; others: Pack[] } {
  return {
    own: PACKS.filter((p) => trades.includes(p.trade)),
    others: PACKS.filter((p) => !trades.includes(p.trade)).sort((a, b) => a[lang].localeCompare(b[lang], lang)),
  };
}

export function getPack(id: string): Pack | undefined {
  return PACKS.find((p) => p.id === id);
}

/** All materials from all packs, by key. Keys must be unique across packs. */
export const MATERIALS: Record<string, Material> = Object.assign({}, ...PACKS.map((p) => p.materials));

export function runPack(pack: Pack, values: Values, settings?: Settings | null, book?: PriceBook | null): PackResult {
  return pack.compute(makeInputs(pack, values, settings, book));
}

export function materialPrice(key: string, book?: PriceBook | null): number {
  const m = MATERIALS[key];
  return m ? priceOf(m, key, book) : 0;
}

/** The value of each rule for a business: its own number, or the pack's default. */
export function ruleValue(pack: Pack, id: string, saved?: Settings | null): number {
  return makeInputs(pack, {}, saved, null).rule(id);
}

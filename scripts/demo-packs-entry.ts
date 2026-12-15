// Entry for the demo's calculator bundle (demo-packs.js). The demo at the repo
// root reuses the real app's trade packs so both calculators agree.
// Rebuild with: scripts/build-demo-packs.sh
import { PACKS, MATERIALS, runPack } from "../web/src/lib/packs/index.ts";
import { TRADE_INFO } from "../web/src/config/trades.ts";

(globalThis as Record<string, unknown>).CuadrixPacks = { PACKS, MATERIALS, runPack, TRADE_INFO };

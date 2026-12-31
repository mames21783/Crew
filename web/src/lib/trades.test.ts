import { test } from "node:test";
import assert from "node:assert/strict";
import { TRADES, TRADE_INFO, inTradeOrder, tradesByName } from "../config/trades.ts";
import { packsFor } from "./packs/index.ts";

test("the trades list reads A to Z in each language, with Other last", () => {
  for (const lang of ["es", "en"] as const) {
    const list = tradesByName(lang);
    assert.deepEqual([...list].sort(), [...TRADES].sort());
    assert.equal(list.at(-1), "other");
    const names = list.slice(0, -1).map((k) => TRADE_INFO[k][lang]);
    assert.deepEqual(names, [...names].sort(new Intl.Collator(lang).compare));
  }
  // Accents don't send a name to the end: Árboles comes before Azulejo.
  const es = tradesByName("es");
  assert.ok(es.indexOf("tree_service") < es.indexOf("tile"));
});

test("the main trade doesn't depend on the language the owner picked it in", () => {
  const picked = ["painting", "drywall", "landscaping"] as const;
  const inEs = inTradeOrder(tradesByName("es").filter((k) => (picked as readonly string[]).includes(k)));
  const inEn = inTradeOrder(tradesByName("en").filter((k) => (picked as readonly string[]).includes(k)));
  assert.deepEqual(inEs, inEn);
  assert.equal(inEs[0], "landscaping");
});

test("calculators: the owner's own first, the rest A to Z", () => {
  const { own, others } = packsFor(["fencing", "painting"], "en");
  assert.deepEqual(own.map((p) => p.id), ["painting", "fencing"]);
  const names = others.map((p) => p.en);
  assert.deepEqual(names, [...names].sort(new Intl.Collator("en").compare));
});

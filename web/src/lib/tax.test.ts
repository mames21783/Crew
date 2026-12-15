// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { taxForAddress, zipFromAddress } from "./tax.ts";

test("finds the ZIP at the end of an address", () => {
  assert.equal(zipFromAddress("12 Main St, Apt 10567, Peekskill NY 10566"), "10566");
  assert.equal(zipFromAddress("5 Oak Ave, Yonkers, NY 10701-1234"), "10701");
  assert.equal(zipFromAddress("no zip here"), null);
});

test("New York rates by county and city", () => {
  assert.deepEqual(taxForAddress("1 Main St, White Plains, NY 10601"), { rate: 8.375, place: "Westchester, NY", state: "NY", complete: true });
  assert.equal(taxForAddress("Yonkers NY 10701")?.rate, 8.875);
  assert.equal(taxForAddress("Brooklyn NY 11201")?.place, "New York City, NY");
  assert.equal(taxForAddress("Brooklyn NY 11201")?.rate, 8.875);
  assert.equal(taxForAddress("Hempstead NY 11550")?.rate, 8.625);
  assert.equal(taxForAddress("Saratoga Springs NY 12866")?.rate, 7);
});

test("other states use the state rate and say when local tax can add more", () => {
  assert.deepEqual(taxForAddress("Newark, NJ 07102"), { rate: 6.625, place: "NJ", state: "NJ", complete: true });
  assert.deepEqual(taxForAddress("Houston TX 77002"), { rate: 6.25, place: "TX", state: "TX", complete: false });
  assert.equal(taxForAddress("Stamford CT 06901")?.rate, 6.35);
  assert.equal(taxForAddress(""), null);
});

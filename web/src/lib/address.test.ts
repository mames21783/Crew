import { test } from "node:test";
import assert from "node:assert/strict";
import { formatSuggestion, suggestionsFrom, jobAddress, needsZip, notesWithoutAddress } from "./address.ts";
import { taxForAddress } from "./tax.ts";

test("formats a full US address with the ZIP last", () => {
  const s = formatSuggestion(
    { housenumber: "25", street: "Midland Avenue", city: "Yonkers", state_code: "ny", postcode: "10704", country_code: "us" },
    "25 midland",
  );
  assert.equal(s, "25 Midland Avenue, Yonkers, NY 10704");
});

test("keeps the typed house number when the result only knows the street", () => {
  const s = formatSuggestion({ street: "Main Street", town: "White Plains", state_code: "NY", postcode: "10601" }, "12 Main");
  assert.equal(s, "12 Main Street, White Plains, NY 10601");
});

test("skips results with no street or no ZIP, and other countries", () => {
  assert.equal(formatSuggestion({ city: "Yonkers", state_code: "NY", postcode: "10704" }, "yonk"), null);
  assert.equal(formatSuggestion({ street: "Main St", city: "Yonkers", state_code: "NY" }, "main"), null);
  assert.equal(formatSuggestion({ street: "Main St", postcode: "10704", country_code: "ca" }, "main"), null);
});

test("drops repeats and caps the list", () => {
  const r = { housenumber: "1", street: "A St", city: "B", state_code: "NY", postcode: "10601" };
  assert.deepEqual(suggestionsFrom([r, r, { ...r, housenumber: "2" }], "1 a", 5), ["1 A St, B, NY 10601", "2 A St, B, NY 10601"]);
  assert.equal(suggestionsFrom(Array.from({ length: 9 }, (_, i) => ({ ...r, housenumber: String(i + 1) })), "a", 5).length, 5);
});

test("a picked suggestion drives the sales-tax lookup", () => {
  const s = formatSuggestion({ housenumber: "25", street: "Midland Ave", city: "Yonkers", state_code: "NY", postcode: "10704" }, "25");
  assert.ok(s);
  assert.equal(taxForAddress(s)?.rate, 8.875);
});

test("drops 'City of' and 'Village of' from place names", () => {
  assert.equal(
    formatSuggestion({ housenumber: "25", street: "Midland Avenue", city: "City of Yonkers", state_code: "NY", postcode: "10705" }, "25"),
    "25 Midland Avenue, Yonkers, NY 10705",
  );
  assert.equal(
    formatSuggestion({ housenumber: "25", street: "Midland Avenue", village: "Village of Tuckahoe", state_code: "NY", postcode: "10707" }, "25"),
    "25 Midland Avenue, Tuckahoe, NY 10707",
  );
});

test("a job with only the street gets the customer's whole address", () => {
  const saved = "25 Midland Ave, Yonkers, NY 10704";
  assert.equal(jobAddress("25 midland ave", saved), saved);
  assert.equal(jobAddress("25 Midland Ave, Yonkers", saved), saved);
  assert.equal(jobAddress("", saved), saved);
  // A different place, or a number that only starts the same, is the owner's to keep.
  assert.equal(jobAddress("2", saved), "2");
  assert.equal(jobAddress("9 Oak St, Rye, NY 10580", saved), "9 Oak St, Rye, NY 10580");
  assert.equal(jobAddress("25 Midland Ave", ""), "25 Midland Ave");
});

test("needsZip", () => {
  assert.equal(needsZip("25 Midland Ave"), true);
  assert.equal(needsZip("25 Midland Ave, Yonkers, NY 10704"), false);
  assert.equal(needsZip(" "), false);
});

test("the address an iPhone also puts in the notes is left out", () => {
  const address = "25 Midland Avenue, Yonkers, NY 10704";
  assert.equal(notesWithoutAddress("25 Midland Ave", address), "");
  assert.equal(notesWithoutAddress("25 Midland Ave\nYonkers NY 10704", address), "");
  assert.equal(notesWithoutAddress("12 Oak Rd", "12 Oak Road, Rye, NY 10580"), "");
  for (const own of ["25 Midland Ave, back door", "25 Midland Ave\nDog in the yard", "27 Midland Ave", "Dog in the yard", "2 dogs", ""]) {
    assert.equal(notesWithoutAddress(own, address), own);
  }
  assert.equal(notesWithoutAddress("25 Midland Ave", ""), "25 Midland Ave");
});

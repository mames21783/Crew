import assert from "node:assert/strict";
import { test } from "node:test";
import { isOwnerThemselves } from "./practice.ts";

const owner = { name: "José Rivera", phone: "(914) 555-0142" };

test("the owner practicing on themselves", () => {
  assert.ok(isOwnerThemselves(owner, { name: "Pepe", phone: "+19145550142", first: false }));
  assert.ok(isOwnerThemselves({ ...owner, signInPhone: "19145550199" }, { name: "Pepe", phone: "914 555 0199", first: false }));
  assert.ok(isOwnerThemselves(owner, { name: "jose rivera", phone: "9145550100", first: false }));
  assert.ok(isOwnerThemselves({ name: "Michael", phone: "" }, { name: "Michael Ames", phone: "9145550100", first: true }));
});

test("never for a real customer", () => {
  assert.equal(isOwnerThemselves(owner, { name: "Jane Smith", phone: "9145550111", first: true }), false);
  assert.equal(isOwnerThemselves(owner, { name: "Ana Rivera", phone: "9145550111", first: true }), false);
  assert.equal(isOwnerThemselves({ name: "Michael", phone: "" }, { name: "Michael Smith", phone: "9145550111", first: false }), false);
  assert.equal(isOwnerThemselves({ name: "", phone: "" }, { name: "", phone: "", first: true }), false);
});

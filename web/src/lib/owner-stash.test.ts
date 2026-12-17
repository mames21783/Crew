// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { hasStash, isAuthCookie, restorePlan, stashPlan } from "./owner-stash.ts";

const owner = [
  { name: "sb-abc-auth-token.0", value: "part0" },
  { name: "sb-abc-auth-token.1", value: "part1" },
  { name: "lang", value: "es" },
];

test("only Supabase sign-in cookies count", () => {
  assert.equal(isAuthCookie("sb-abc-auth-token"), true);
  assert.equal(isAuthCookie("sb-abc-auth-token.3"), true);
  assert.equal(isAuthCookie("sb-abc-auth-token-code-verifier"), false);
  assert.equal(isAuthCookie("lang"), false);
});

test("opening the demo puts the owner's sign-in aside and leaves other cookies alone", () => {
  const plan = stashPlan(owner);
  assert.deepEqual(plan.set, [
    { name: "cx-owner.sb-abc-auth-token.0", value: "part0" },
    { name: "cx-owner.sb-abc-auth-token.1", value: "part1" },
  ]);
  assert.deepEqual(plan.clear, ["sb-abc-auth-token.0", "sb-abc-auth-token.1"]);
});

test("leaving the demo brings the owner's sign-in back exactly", () => {
  const stashed = stashPlan(owner).set;
  const demo = [{ name: "sb-abc-auth-token", value: "demo" }, ...stashed];
  assert.equal(hasStash(demo), true);
  const plan = restorePlan(demo);
  assert.deepEqual(plan.set, [
    { name: "sb-abc-auth-token.0", value: "part0" },
    { name: "sb-abc-auth-token.1", value: "part1" },
  ]);
  assert.deepEqual(plan.clear, ["cx-owner.sb-abc-auth-token.0", "cx-owner.sb-abc-auth-token.1"]);
});

test("no owner put aside means nothing to bring back", () => {
  assert.equal(hasStash(owner), false);
  assert.deepEqual(restorePlan(owner).set, []);
});

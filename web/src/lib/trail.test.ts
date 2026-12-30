// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { arrive, backFrom, isTracked, type Stop } from "./trail.ts";

const walk = (...urls: (string | [string, Parameters<typeof arrive>[2]])[]) =>
  urls.reduce<Stop[]>((t, u) => (typeof u === "string" ? arrive(t, u) : arrive(t, u[0], u[1])), []);
const urls = (t: Stop[]) => t.map((s) => s.url);
const saved = { submitted: true };

test("back goes to the screen before, not the usual one", () => {
  const t = walk("/home", "/customers/1", "/schedule/9");
  assert.deepEqual(backFrom(t, "/schedule/9", "/schedule?dia=2027-01-04"), { href: "/customers/1", browser: true });
});

test("opened from a link: the screen's usual way back", () => {
  assert.equal(backFrom(walk("/schedule/9"), "/schedule/9", "/schedule").href, "/schedule");
  assert.equal(backFrom([], "/schedule/9", "/schedule").href, "/schedule");
});

test("after saving, back skips the form", () => {
  const t = walk("/home", "/customers/1", "/schedule/new?customer=1", ["/schedule/9?nuevo=1", saved]);
  assert.deepEqual(backFrom(t, "/schedule/9", "/schedule"), { href: "/customers/1", browser: false });
  // Editing returns to the record, and back from there isn't the form.
  const e = walk("/home", "/schedule", "/schedule/9", "/schedule/9/edit", ["/schedule/9", saved]);
  assert.deepEqual(urls(e), ["/home", "/schedule", "/schedule/9"]);
  // Canceling does the same.
  assert.deepEqual(urls(walk("/home", "/customers/1", "/customers/1/edit", "/customers/1")), ["/home", "/customers/1"]);
  assert.deepEqual(urls(walk("/home", "/expenses/new", "/expenses")), ["/home", "/expenses"]);
});

test("a form left open for a moment is still there on the way back", () => {
  const t = walk("/home", "/estimates/new?customer=1", "/call");
  assert.equal(backFrom(t, "/call", "/home").href, "/estimates/new?customer=1");
});

test("a deleted record isn't gone back to", () => {
  assert.deepEqual(urls(walk("/home", "/papers", "/papers/3", ["/papers", saved])), ["/home", "/papers"]);
  // Making an invoice from an estimate isn't a delete.
  assert.equal(backFrom(walk("/estimates/1", ["/invoices/2", saved]), "/invoices/2", "/money").href, "/estimates/1");
});

test("weeks and filters count as one screen, and the last one is kept", () => {
  const t = walk("/home", "/schedule", "/schedule?dia=2027-01-11", "/schedule?vista=mes&dia=2027-01-13", "/schedule/9");
  assert.equal(backFrom(t, "/schedule/9", "/schedule?dia=2027-01-13").href, "/schedule?vista=mes&dia=2027-01-13");
});

test("a screen with steps goes back one step, then out", () => {
  const t = walk("/home", "/messages", "/messages/new", "/messages/new?tel=1");
  assert.equal(backFrom(t, "/messages/new", "/messages/new").href, "/messages/new");
  assert.equal(backFrom(t, "/messages/new", "/messages").href, "/messages");
});

test("back to settings opens the part it came from, and one-time messages aren't repeated", () => {
  assert.equal(backFrom(walk("/settings?saved=business", "/papers"), "/papers", "/settings?open=team").href, "/settings?open=team");
  assert.deepEqual(backFrom(walk("/schedule/9?nuevo=1", "/customers/1"), "/customers/1", "/customers"), { href: "/schedule/9", browser: false });
});

test("going back twice, by arrow or by swipe, never bounces", () => {
  const deep = walk("/home", "/customers/1", "/estimates/2", "/invoices/3");
  for (const how of [{ back: true }, { popped: true }]) {
    const one = arrive(deep, "/estimates/2", how);
    assert.equal(backFrom(one, "/estimates/2", "/estimates").href, "/customers/1");
    assert.equal(backFrom(one, "/estimates/2", "/estimates").browser, Boolean("popped" in how));
  }
});

test("customers' links and sign-in aren't part of it", () => {
  assert.ok(isTracked("/schedule/9?nuevo=1") && isTracked("/dia"));
  assert.ok(!isTracked("/e/abc") && !isTracked("/login") && !isTracked("/founder") && !isTracked("/i/abc"));
});

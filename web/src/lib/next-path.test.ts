import assert from "node:assert/strict";
import { test } from "node:test";
import { safeNext, withNext } from "./next-path.ts";

test("keeps this site's own screens", () => {
  assert.equal(safeNext("/messages/617e9a38"), "/messages/617e9a38");
  assert.equal(safeNext("/schedule?day=2026-12-23"), "/schedule?day=2026-12-23");
  assert.equal(safeNext("/report?link=1"), "/report");
});

test("never leaves this site", () => {
  for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "/\t/evil.com", "/.//evil.com", "javascript:alert(1)", "", null, undefined, ["/home"]]) {
    assert.equal(safeNext(bad), null, String(bad));
  }
});

test("skips sign-in pages, server addresses and Home (the default)", () => {
  for (const skip of ["/login?next=/x", "/auth/signout", "/api/chat-media/1", "/demo", "/x/../auth/callback", "/", "/home"]) {
    assert.equal(safeNext(skip), null, skip);
  }
});

test("adds the screen to an address", () => {
  assert.equal(withNext("/login", "/messages/1"), "/login?next=%2Fmessages%2F1");
  assert.equal(withNext("/login?error=link", "/a?b=1"), "/login?error=link&next=%2Fa%3Fb%3D1");
  assert.equal(withNext("/login", null), "/login");
});

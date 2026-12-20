import { test } from "node:test";
import assert from "node:assert/strict";
import { deviceLabel, initialsOf, todayNY, validSignaturePng } from "./common.ts";

test("initials from a name", () => {
  assert.equal(initialsOf("Miguel Ángel Prueba"), "MÁP");
  assert.equal(initialsOf("  ana  "), "A");
  assert.equal(initialsOf("a b c d e"), "ABCD");
});

test("signature must be empty or a PNG", () => {
  assert.ok(validSignaturePng(""));
  assert.ok(validSignaturePng("data:image/png;base64,iVBORw0KGgoAAAA="));
  assert.ok(!validSignaturePng("data:image/svg+xml;base64,PHN2Zz4="));
  assert.ok(!validSignaturePng("data:image/png;base64,PHN2Zz4="));
  assert.ok(!validSignaturePng("data:image/png;base64,iVBORw0KGgo<script>"));
});

test("New York date", () => {
  assert.equal(todayNY(new Date("2026-12-21T03:00:00Z")), "2026-12-20");
});

test("device label", () => {
  assert.equal(deviceLabel("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1"), "Safari on iPhone");
});

import { sections } from "./common.ts";
test("sections split at blank lines", () => {
  assert.deepEqual(sections("A\nB\n\n  \nC\r\n\r\nD"), ["A\nB", "C", "D"]);
});

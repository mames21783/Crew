import assert from "node:assert/strict";
import { test } from "node:test";
import { listenParts } from "./listen-parts.ts";

test("short first piece, nothing lost, order kept", () => {
  const sentences = Array.from({ length: 40 }, (_, i) => `This is sentence number ${i} of the estimate.`);
  const parts = listenParts(sentences);
  assert.ok(parts[0].length <= 120);
  assert.ok(parts.every((p) => p.length <= 600));
  assert.ok(parts.length < 6);
  assert.equal(parts.join(" "), sentences.join(" "));
});

test("a very long sentence is cut between words", () => {
  const long = Array.from({ length: 300 }, () => "palabra").join(" ");
  const parts = listenParts(["Hola.", long, "Adiós."]);
  assert.ok(parts.every((p) => p.length <= 600));
  assert.equal(parts.join(" "), `Hola. ${long} Adiós.`);
});

test("nothing to say", () => assert.deepEqual(listenParts(["", " "]), []));

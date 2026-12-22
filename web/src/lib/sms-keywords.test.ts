import { test } from "node:test";
import assert from "node:assert/strict";
import { keywordOf } from "./sms-keywords.ts";

test("STOP and START are read only as the whole message", () => {
  assert.equal(keywordOf("STOP"), "stop");
  assert.equal(keywordOf(" stop. "), "stop");
  assert.equal(keywordOf("Unsubscribe"), "stop");
  assert.equal(keywordOf("parar"), "stop");
  assert.equal(keywordOf("start"), "start");
  assert.equal(keywordOf("Can you stop by tomorrow?"), null);
  assert.equal(keywordOf("Hola"), null);
});

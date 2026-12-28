import assert from "node:assert/strict";
import test from "node:test";
import { normalizeMessage } from "./health-rules.ts";
import { isLinkToken } from "./link-token.ts";

test("short links and the long ones already sent both work", () => {
  assert.ok(isLinkToken("k7mq2xw9tn4hc3pz"));
  assert.ok(isLinkToken("ab12".repeat(16)));
  for (const bad of ["", "k7mq2xw9tn4hc3p", "k7mq2xw9tn4hc3p/", "K7MQ2XW9TN4HC3PZ", "a".repeat(129)]) assert.ok(!isLinkToken(bad), bad);
});

test("a short link's secret is kept out of the error list", () => {
  assert.equal(normalizeMessage("failed at /e/k7mq2xw9tn4hc3pz now"), "failed at /e/<hex> now");
});

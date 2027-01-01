import { test } from "node:test";
import assert from "node:assert/strict";
import {
  businessesForCaller, callablePhone, callCostMicros, FIRST_PICK, langOfKey, offerOther, offerThenGo, relayTag, relayToken, say, takeSentences, validRelayToken, xml,
} from "./call-rules.ts";

test("only US and Canada numbers can be called", () => {
  assert.equal(callablePhone("(914) 555-0142"), "+19145550142");
  assert.equal(callablePhone("+1 914 555 0142"), "+19145550142");
  assert.equal(callablePhone("+18095550142"), null); // Dominican Republic: +1 but international rates
  assert.equal(callablePhone("900-555-0142"), null);
  assert.equal(callablePhone("+525512345678"), null);
  assert.equal(callablePhone("911"), null);
  assert.equal(callablePhone(""), null);
});

test("a call's cost counts both sides, rounded up to the minute", () => {
  // 5 minutes out: 2 x 5 x ($0.014 + $0.07)
  assert.equal(callCostMicros({ ownerSeconds: 300, customerSeconds: 299, direction: "out", translated: true }), 840_000);
  assert.equal(callCostMicros({ ownerSeconds: 60, customerSeconds: 60, direction: "in", translated: true }), 162_500);
  assert.equal(callCostMicros({ ownerSeconds: 60, customerSeconds: 60, direction: "in", translated: false }), 22_500);
  assert.equal(callCostMicros({ ownerSeconds: 10, customerSeconds: 0, direction: "out", translated: true }), 84_000);
});

test("the pass only opens its own side of its own call", () => {
  const t = relayToken("secret", "call-1", "owner");
  assert.ok(validRelayToken("secret", "call-1", "owner", t));
  assert.ok(!validRelayToken("secret", "call-1", "customer", t));
  assert.ok(!validRelayToken("secret", "call-2", "owner", t));
  assert.ok(!validRelayToken("", "call-1", "owner", relayToken("", "call-1", "owner")));
  assert.ok(!validRelayToken("secret", "call-1", "owner", ""));
});

test("finished sentences are split off, numbers are not", () => {
  assert.deepEqual(takeSentences("We can start on Monday. It takes"), { ready: ["We can start on Monday."], rest: "It takes" });
  assert.deepEqual(takeSentences("The total is $1,200.50 and"), { ready: [], rest: "The total is $1,200.50 and" });
  assert.deepEqual(takeSentences("We can start on Monday."), { ready: [], rest: "We can start on Monday." });
  assert.deepEqual(takeSentences("Yes. We can do that. And"), { ready: ["Yes. We can do that."], rest: "And" });
  assert.deepEqual(takeSentences("Dr. Smith"), { ready: [], rest: "Dr. Smith" });
});

test("names can't break out of the call instructions", () => {
  assert.equal(xml(`Tom & "Jo" <Dial>`), "Tom &amp; &quot;Jo&quot; &lt;Dial&gt;");
  const tag = relayTag({ wsUrl: "wss://x/y", doneUrl: "https://x/d?call=1&side=owner", lang: "en", greeting: say.greetingOut.en({ business: `A"/><Dial>`, customer: "" }), callId: "1", side: "customer", token: "t" });
  assert.ok(!tag.includes("<Dial>"));
  assert.ok(tag.includes("call=1&amp;side=owner"));
});

test("listening is fast, and plain when Twilio refuses that", () => {
  const tag = (lang: "es" | "en", plain?: boolean) => relayTag({ wsUrl: "wss://x/y", doneUrl: "https://x/d", lang, greeting: "", callId: "1", side: "owner", token: "t", plain });
  assert.match(tag("en"), /speechModel="flux"/);
  assert.match(tag("es"), /turnDetection="true"/);
  assert.doesNotMatch(tag("es"), /flux/);
  assert.doesNotMatch(tag("en", true), /flux|speechTimeout|turnDetection/);
});

test("every call starts with the business name and the translation notice", () => {
  for (const g of [say.greetingOut, say.greetingIn]) {
    assert.match(g.en({ business: "Rivera Painting", customer: "" }), /Rivera Painting.*computer.*not recorded.*hang up/);
    assert.match(g.es({ business: "Rivera Painting", customer: "" }), /Rivera Painting.*computadora.*No se graba.*colgar/);
  }
});

test("a caller gets each business once, latest contact first", () => {
  const list = businessesForCaller([
    { business_id: "a", at: "2026-12-01T00:00:00Z" }, { business_id: "b", at: "2026-12-10T00:00:00Z" }, { business_id: "a", at: "2026-12-20T00:00:00Z" }, { business_id: "c", at: null },
  ]);
  assert.deepEqual(list.map((x) => x.business_id), ["a", "b", "c"]);
});

test("every call offers the other language, with the same keys", () => {
  const xmlOut = offerThenGo("en", "https://x.test/go?b=1&lang=en");
  assert.match(xmlOut, /<Gather[^>]*action="https:\/\/x\.test\/go\?b=1&amp;lang=en"><Say language="es-US"[^>]*>Para español, marca 2\.<\/Say><\/Gather><Redirect method="POST">https:\/\/x\.test\/go\?b=1&amp;lang=en<\/Redirect>/);
  assert.match(offerOther("es"), /For English, press 1\./);
  assert.deepEqual(["1", "2", "3", "9", undefined].map(langOfKey), ["en", "es", null, null, null]);
  assert.ok(FIRST_PICK > 2 && FIRST_PICK + 4 <= 9, "businesses never share a key with a language or with help");
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { pushAddressOk, readSubscription, worthAnAlert } from "./web-push-rules.ts";

test("alerts only go to the browsers' own push services", () => {
  for (const ok of ["https://web.push.apple.com/abc", "https://fcm.googleapis.com/fcm/send/x:y", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://wns2-by3p.notify.windows.com/w/?token=x"]) assert.ok(pushAddressOk(ok), ok);
  for (const bad of ["http://web.push.apple.com/abc", "https://evil.example/push.apple.com", "https://push.apple.com.evil.example/", "https://evilpush.apple.com.example/", "https://notpush.apple.com/", "https://fcm.googleapis.com:8443/", "https://169.254.169.254/", "nope"]) assert.ok(!pushAddressOk(bad), bad);
  assert.ok(pushAddressOk("http://127.0.0.1:4020/webpush/1", "http://127.0.0.1:4020"));
});

test("a subscription needs both keys, of the right size", () => {
  const keys = { p256dh: Buffer.alloc(65, 4).toString("base64url"), auth: Buffer.alloc(16, 1).toString("base64url") };
  const endpoint = "https://web.push.apple.com/abc";
  assert.deepEqual(readSubscription({ endpoint, keys }), { endpoint, ...keys });
  assert.equal(readSubscription({ endpoint, keys: { ...keys, auth: "AAAA" } }), null);
  assert.equal(readSubscription({ endpoint }), null);
  assert.equal(readSubscription(null), null);
});

test("signed, declined and paid alert the owner; a chat message doesn't", () => {
  assert.ok(worthAnAlert({ kind: "invoicePaid", customer: "", amount: "$1", url: "/" }));
  assert.ok(worthAnAlert({ kind: "documentSigned", doc: "agreement", customer: "", amount: "", url: "/" }));
  assert.ok(worthAnAlert({ kind: "rescheduleAsked", customer: "", url: "/" }));
  assert.ok(!worthAnAlert({ kind: "customerMessage", customer: "", text: "", url: "/" }));
});

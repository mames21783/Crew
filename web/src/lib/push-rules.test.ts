import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, verify } from "node:crypto";
import { apnsJwt, apnsPayload, deadToken, fcmPayload, googleAssertion, parseServiceAccount, pushText, safePath } from "./push-rules.ts";
import { isStoreAppAgent } from "./store-app.ts";

test("push words in both languages", () => {
  const es = pushText({ kind: "invoicePaid", customer: "Ana López", amount: "$1,250.00", url: "/invoices/1" }, "es");
  assert.equal(es.title, "💵 Te pagaron");
  assert.equal(es.body, "Ana López pagó $1,250.00.");
  const en = pushText({ kind: "estimateAccepted", customer: "", url: "/estimates/9" }, "en");
  assert.equal(en.body, "A customer signed and accepted your estimate.");
  const msg = pushText({ kind: "customerMessage", customer: "Bob", text: "x".repeat(400), url: "/messages/2" }, "en");
  assert.equal(msg.title, "Bob");
  assert.ok(msg.body.length <= 180 && msg.body.endsWith("…"));
});

test("a signed change order asks for the owner's signature", () => {
  const event = { kind: "documentSigned", doc: "change_order", customer: "Ana López", amount: "+$250.00", url: "/documents/1" } as const;
  assert.equal(pushText(event, "en").title, "✍️ Your customer signed. Your signature is next.");
  assert.equal(pushText(event, "en").body, "Ana López signed the change order (+$250.00). Open it to sign for your business.");
  assert.equal(pushText({ ...event, doc: "agreement", amount: "" }, "es").body, "Ana López firmó el acuerdo. Ábrelo para firmar tú.");
  assert.equal(pushText({ kind: "documentDeclined", doc: "change_order", customer: "Bob", url: "/documents/1" }, "en").body, "Bob declined the change order.");
});

test("a tapped notice only opens Cuadrix screens", () => {
  assert.equal(safePath("/estimates/abc-123"), "/estimates/abc-123");
  assert.equal(safePath("https://evil.example"), "/home");
  assert.equal(safePath("//evil.example"), "/home");
  assert.equal(safePath("javascript:alert(1)"), "/home");
  assert.equal(apnsPayload({ title: "t", body: "b", url: "//x" }).url, "/home");
  assert.equal(fcmPayload("tok", { title: "t", body: "b", url: "/home" }).message.android.notification.channel_id, "cuadrix");
});

test("Apple token is a valid ES256 signature", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const jwt = apnsJwt("KEY123", "TEAM456", pem, 1_700_000_000);
  const [h, c, s] = jwt.split(".");
  assert.deepEqual(JSON.parse(Buffer.from(h, "base64url").toString()), { alg: "ES256", kid: "KEY123" });
  assert.deepEqual(JSON.parse(Buffer.from(c, "base64url").toString()), { iss: "TEAM456", iat: 1_700_000_000 });
  assert.ok(verify("sha256", Buffer.from(`${h}.${c}`), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url")));
});

test("Google assertion is a valid RS256 signature", () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const sa = parseServiceAccount(JSON.stringify({ project_id: "cuadrix", client_email: "push@cuadrix.iam", private_key: pem.replace(/\n/g, "\\n") }));
  assert.ok(sa);
  const jwt = googleAssertion(sa.clientEmail, sa.privateKey, 1_700_000_000);
  const [h, c, s] = jwt.split(".");
  const claims = JSON.parse(Buffer.from(c, "base64url").toString());
  assert.equal(claims.scope, "https://www.googleapis.com/auth/firebase.messaging");
  assert.equal(claims.exp - claims.iat, 3600);
  assert.ok(verify("RSA-SHA256", Buffer.from(`${h}.${c}`), publicKey, Buffer.from(s, "base64url")));
  assert.equal(parseServiceAccount("not json"), null);
  assert.equal(parseServiceAccount("{}"), null);
});

test("dead tokens are forgotten, other failures are not", () => {
  assert.ok(deadToken("ios", 410, ""));
  assert.ok(deadToken("ios", 400, '{"reason":"BadDeviceToken"}'));
  assert.ok(!deadToken("ios", 403, '{"reason":"InvalidProviderToken"}'));
  assert.ok(deadToken("android", 404, ""));
  assert.ok(deadToken("android", 400, '{"error":{"details":[{"errorCode":"UNREGISTERED"}]}}'));
  assert.ok(!deadToken("android", 500, "INTERNAL"));
});

test("the store app is recognized by its user agent", () => {
  assert.ok(isStoreAppAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 CuadrixApp"));
  assert.ok(!isStoreAppAgent("Mozilla/5.0 (iPhone) Safari/604.1"));
  assert.ok(!isStoreAppAgent(null));
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { inviteLink, inviteMessage, packStart, readStart, startNames } from "./start.ts";

test("names survive the link and the cookie", () => {
  const names = startNames("Luis  Ñúñez", "Luis & Sons <b>");
  assert.deepEqual(names, { owner: "Luis Ñúñez", business: "Luis & Sons b" });
  assert.deepEqual(readStart(packStart(names)), names);
  const url = new URL(inviteLink("https://cuadrix.app", names, "es"));
  assert.equal(url.pathname, "/hola");
  assert.equal(url.searchParams.get("negocio"), "Luis & Sons b");
  assert.ok(!url.href.includes("+"));
});

test("a broken or missing cookie is just no names", () => {
  for (const v of [undefined, "", "%", "{}", "null", "[1,2]"]) assert.deepEqual(readStart(v), { owner: "", business: "" });
});

test("the message greets by first name and carries the link", () => {
  const names = startNames("Luis Pérez", "");
  assert.match(inviteMessage(names, "es", "https://x.test/hola"), /^Hola Luis\. [^]*\n\nhttps:\/\/x\.test\/hola$/);
  assert.match(inviteMessage(startNames("", ""), "en", "https://x.test"), /^Hi\. /);
});

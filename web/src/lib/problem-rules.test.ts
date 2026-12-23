import { test } from "node:test";
import assert from "node:assert/strict";
import { describeDevice, field, helpEmail, helpKind, imageExtension, safePath, whoReported } from "./problem-rules.ts";

test("describes phones and computers in plain words", () => {
  assert.equal(
    describeDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1"),
    "iPhone · iOS 18.2 · Safari",
  );
  assert.equal(
    describeDevice("Mozilla/5.0 (Linux; Android 14; SM-S918U) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"),
    "Android phone · Android 14 · Chrome",
  );
  assert.equal(
    describeDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0"),
    "Windows PC · Edge",
  );
  assert.equal(describeDevice(""), "Unknown device");
});

test("keeps only paths inside the app", () => {
  assert.equal(safePath("/estimates/new?customer=1"), "/estimates/new?customer=1");
  assert.equal(safePath("https://evil.example"), "");
  assert.equal(safePath("//evil.example"), "");
  assert.equal(safePath("/a\nb"), "/ab");
});

test("accepts only pictures", () => {
  assert.equal(imageExtension("image/jpeg"), "jpg");
  assert.equal(imageExtension("image/png; x=1"), "png");
  assert.equal(imageExtension("application/pdf"), null);
  assert.equal(imageExtension(null), null);
});

test("short fields and who reported", () => {
  assert.equal(field("  a\n\n b ", 10), "a b");
  assert.equal(field("x".repeat(50), 5), "xxxxx");
  assert.equal(whoReported("Luis", "Rivera Painting"), "Luis (Rivera Painting)");
  assert.equal(whoReported("", "Rivera Painting"), "Rivera Painting");
  assert.equal(whoReported("", ""), "Someone");
});

test("keeps only the kinds of help request the database knows", () => {
  assert.equal(helpKind("question"), "question");
  assert.equal(helpKind("drop table"), "");
  assert.equal(helpKind(null), "");
});

test("the email copy has what's needed to diagnose it, escaped, and says where the picture is", () => {
  const base = {
    id: "abc", summary: "They can't send an estimate.", kind: "problem", note: "No me deja <b>mandar</b>\nel estimado", who: "Luis (Rivera Painting)", role: "owner",
    page: "/estimates/3", pageTitle: "Estimado", device: "iPhone · iOS 18.2 · Safari", userAgent: "UA", appLang: "es", localTime: "9 PM", errors: "TypeError: x", hasPicture: true, link: "https://cuadrix.app/founder/problems",
  };
  const mail = helpEmail(base);
  assert.equal(mail.subject, "Help: Problem from Luis (Rivera Painting): They can't send an estimate.");
  for (const s of ["They can't send an estimate.", "No me deja <b>mandar</b>", "/estimates/3", "iPhone", "TypeError: x", "sign-in needed"]) assert.ok(mail.text.includes(s), s);
  assert.ok(mail.html.includes("&lt;b&gt;mandar&lt;/b&gt;<br>el estimado"));
  assert.ok(!mail.html.includes("<b>"));
  // No summary: their own words lead the subject.
  assert.match(helpEmail({ ...base, summary: "", kind: "" }).subject, /^Help: Help request from .*: No me deja/);
});

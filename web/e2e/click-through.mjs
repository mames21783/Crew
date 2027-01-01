// Cuadrix click-through: signs in a fake test owner, adds fake customers and
// clicks through every main screen at phone size, saving a screenshot of each.
// See e2e/README.md for how to run it. NEVER point this at the real database.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { createHmac } from "node:crypto";

// Plain require so a globally installed Playwright is found too (npm i -g playwright).
const { chromium, devices } = createRequire(import.meta.url)("playwright");

const BASE = process.env.APP_URL || "http://localhost:3000";
const SB_URL = (process.env.SUPABASE_URL || "http://127.0.0.1:54321").replace(/\/+$/, "");
const SB_SECRET = process.env.SUPABASE_SECRET_KEY || "";
const OUT = process.env.SHOTS_DIR || path.resolve("e2e/shots");
const PROD_HINTS = (process.env.PROD_SUPABASE_REFS || "").split(",").filter(Boolean);

if (!SB_SECRET) throw new Error("Set SUPABASE_SECRET_KEY (the TEST project's secret key, or the local one).");
if (PROD_HINTS.some((ref) => SB_URL.includes(ref)) || /crew-jet-nine|cuadrix\.app/.test(BASE)) {
  throw new Error("This looks like the real app or database. Use the test project or local Supabase only.");
}
fs.mkdirSync(OUT, { recursive: true });

const run = Date.now().toString(36);
const EMAIL = `owner-${run}@cuadrix-test.local`;
const results = [];
let shotNo = 0;
let expectNotFound = false;

// ---------- helpers ----------
async function admin(pathname, { method = "GET", body, rest = false } = {}) {
  const url = `${SB_URL}/${rest ? "rest/v1" : "auth/v1/admin"}/${pathname}`;
  const res = await fetch(url, {
    method,
    headers: { apikey: SB_SECRET, Authorization: `Bearer ${SB_SECRET}`, "content-type": "application/json", Prefer: "return=representation" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${pathname} → ${res.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

// A fake microphone (it beeps), for the customer translator.
const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const ctx = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: Number(process.env.SHOT_SCALE) || 1, timezoneId: "America/New_York", locale: "es-US", permissions: ["clipboard-read", "clipboard-write", "microphone"] });
// The question about alerts would cover the bottom of Home; its own step brings it back.
await ctx.addInitScript(() => { if (!window.name.includes("ask-alerts")) localStorage.setItem("cuadrix_push_asked", "1"); });
// `page` is the phone. The laptop steps swap in a laptop-size page for a while.
let page = await ctx.newPage();
let problems = [];
watch(page);
function watch(page) {
page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
page.on("console", (m) => {
  if (m.type() !== "error") return;
  const text = m.text();
  // The test browser sets caret-color on inputs, which React reports as a hydration mismatch. Not an app bug.
  if (text.includes("hydrat")) {
    // Keep only the lines React marks as different (+ client, - server).
    const diff = text.split("\n").filter((l) => /^[+-] /.test(l.trim()) && !l.includes("caret-color"));
    if (diff.length) problems.push(`hydration mismatch: ${diff.slice(0, 6).map((l) => l.trim()).join(" | ").slice(0, 400)}`);
    return;
  }
  problems.push(`console: ${text.slice(0, 300)}`);
});
page.on("response", (r) => { if (r.status() >= 500) problems.push(`HTTP ${r.status()} ${r.url()}`); });
}

/** `screen`: only what the owner sees at that moment, not the whole page. */
async function shot(name, screen = false) {
  shotNo += 1;
  const file = path.join(OUT, `${String(shotNo).padStart(2, "0")}-${name}.png`);
  await page.screenshot({ path: file, fullPage: !screen });
  return file;
}

/** E2E_ONLY="sign-in|onboarding|add-customer|my-step" runs just the steps whose name matches. */
const ONLY = process.env.E2E_ONLY ? new RegExp(process.env.E2E_ONLY) : null;

async function step(name, fn) {
  if (ONLY && !ONLY.test(name)) return;
  problems = [];
  let error = null;
  try { await fn(); } catch (e) { error = e.message.split("\n").slice(0, process.env.E2E_VERBOSE ? 12 : 1).join("\n      "); }
  await page.waitForTimeout(300);
  const body = await page.innerText("body").catch(() => "");
  if (expectNotFound) { expectNotFound = false; problems = problems.filter((p) => !p.includes("404")); }
  else if (/Application error|Internal Server Error|This page could not be found|Something went wrong|Algo salió mal/i.test(body) || await page.getByTestId("not-found").count()) problems.push("error page shown");
  // Nothing may stick out past the side of the phone: iPhones then shrink the page and leave a strip.
  const wide = await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    if (w > 500 || document.documentElement.scrollWidth <= w) return "";
    const out = [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > w + 1).at(-1);
    return `${document.documentElement.scrollWidth} > ${w}: ${out?.outerHTML.slice(0, 120) ?? ""}`;
  }).catch(() => "");
  if (wide) problems.push(`page wider than the phone: ${wide}`);
  const file = await shot(name).catch(() => "");
  const ok = !error && problems.length === 0;
  results.push({ name, ok, error, problems: [...problems], url: page.url(), file });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${error ? `\n      ${error}` : ""}${problems.map((p) => `\n      ${p}`).join("")}`);
}

// Each step starts with an empty estimate, not one an earlier step left unfinished. The steps
// about unfinished estimates use page.goto themselves.
const forgetDrafts = () => page.evaluate(() => Object.keys(localStorage)
  .filter((k) => /^cuadrix-(estimate-draft|visit-conversation):/.test(k)).forEach((k) => localStorage.removeItem(k))).catch(() => {});
const go = async (p) => {
  if (/^\/estimates\/(new|[^/]+\/edit)/.test(p)) {
    // Leave an open estimate first, or it would keep itself again.
    if (page.url().includes("/estimates/")) await page.goto(`${BASE}/estimates`, { waitUntil: "networkidle" });
    await forgetDrafts();
  }
  return page.goto(BASE + p, { waitUntil: "networkidle" });
};
/** Wait until the page's visible text contains this. */
async function see(text, on = page, ms = 10000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    // innerText follows CSS uppercase, so compare without case.
    if ((await on.innerText("body").catch(() => "")).toLowerCase().includes(text.toLowerCase())) return;
    await on.waitForTimeout(250);
  }
  throw new Error(`never saw "${text}" on ${on.url()}`);
}
const tap = (name) => page.getByRole("button", { name }).first().click();
/** Opens a folded part of the page the way a person does, unless it's open already. */
const unfold = async (id, on = page) => {
  const fold = on.getByTestId(id);
  await fold.waitFor();
  if (!(await fold.evaluate((d) => d.open))) await fold.locator("summary").first().click();
};
const link = (name) => page.getByRole("link", { name }).first().click();

/** A one-time sign-in token, like the one in the emailed link. */
async function signInToken(email) {
  const link = await admin("generate_link", { method: "POST", body: { type: "magiclink", email } });
  return link.hashed_token ?? link.properties?.hashed_token;
}

// A made-up job-site photo (a colored square with a word), for before/after photos.
async function fakePhoto(on, color, word) {
  const dataUrl = await on.evaluate(([c0, w]) => {
    const c = document.createElement("canvas");
    c.width = 800; c.height = 600;
    const x = c.getContext("2d");
    x.fillStyle = c0; x.fillRect(0, 0, 800, 600);
    x.fillStyle = "#fff"; x.font = "bold 120px sans-serif"; x.fillText(w, 120, 340);
    return c.toDataURL("image/png");
  }, [color, word]);
  return { name: `${word}.png`, mimeType: "image/png", buffer: Buffer.from(dataUrl.split(",")[1], "base64") };
}

// ---------- the click-through ----------
let customerA, customerB, estimateId, estimateToken, invoiceId, ownerId, secondPhone;

await step("sign-in-page", async () => {
  await go("/login");
  await see("Entrar");
});

const takenTo = async (id) => {
  await page.locator(`[id="${id}"][data-missing="now"]`).waitFor({ timeout: 5000 }).catch(() => { throw new Error(`${id} isn't highlighted`); });
  // Once the page has stopped moving.
  await page.evaluate(() => new Promise((done) => {
    let y = -1, still = 0;
    const look = () => {
      still = window.scrollY === y ? still + 1 : 0;
      y = window.scrollY;
      if (still >= 4) done(); else setTimeout(look, 60);
    };
    look();
  }));
  await page.waitForFunction((i) => {
    const b = document.getElementById(i);
    const r = b.getBoundingClientRect();
    return b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  }, id, { timeout: 5000 }).catch(() => { throw new Error(`${id} is highlighted but can't be seen`); });
};
const pickTrade = async (value) => {
  await page.getByTestId("trades-open").click();
  await page.locator(`input[name="trades"][value="${value}"]`).check();
  await page.getByTestId("trades-done").click();
};

// The link Michael sends: a welcome with their name, how to put it on the phone, then their names already filled in.
await step("invite-link-to-a-new-business", async () => {
  const inviteCtx = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1, timezoneId: "America/New_York", locale: "es-US" });
  const phone = page;
  page = await inviteCtx.newPage();
  watch(page);
  try {
    await go("/hola?dueno=Luis%20P%C3%A9rez&negocio=Luis%20Family%20TEST&lang=es");
    await page.waitForURL(/\/empezar$/);
    await see("Hola, Luis.");
    await see("La prueba es gratis");
    await shot("welcome");
    await page.getByTestId("start-go").click();
    await see("Toca Compartir");
    await shot("welcome-install");
    await page.getByTestId("start-skip-install").click();
    await page.waitForURL(/\/login/);
    const email = `invited-${run}@cuadrix-test.local`;
    await admin("users", { method: "POST", body: { email, email_confirm: true } });
    await go(`/auth/callback?token_hash=${await signInToken(email)}&type=magiclink`);
    await page.waitForURL(/onboarding/);
    if ((await page.inputValue("#name")) !== "Luis Family TEST" || (await page.inputValue("#owner_name")) !== "Luis Pérez") throw new Error("names not filled in");
    await shot("onboarding-names");
    await page.fill("#phone", "914-555-0166");
    await pickTrade("painting");
    await tap(/Guardar y seguir/);
    await page.waitForURL(/\/home/);
    await page.getByTestId("first-steps").waitFor();
    // Signed in already: the link just opens the app.
    await go("/hola?dueno=Luis&lang=es");
    await page.waitForURL(/\/home/);
    await shot("new-home");
  } finally {
    await inviteCtx.close();
    page = phone;
  }
});

// Sign-in codes: Supabase limits how often it sends them. The person must always be
// able to type a code they already have. Supabase's answer is faked here, so no email goes out.
const OTP = "**/auth/v1/otp*";
const fakeOtp = (status, body) => page.route(OTP, (r) => r.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) }));
const typeEmail = (email) => page.getByLabel(/correo/i).fill(email);

await step("sign-in-limit-opens-code-box", async () => {
  await fakeOtp(429, { code: "over_email_send_rate_limit", message: "email rate limit exceeded" });
  await typeEmail(`limit-${run}@cuadrix-test.local`);
  await tap(/Enviar código/);
  await see("Todavía no podemos enviar otro código");
  await page.getByLabel("Código").waitFor();
  await see("Enviar otro código en");
  if (!(await page.getByRole("button", { name: /Enviar otro código en/ }).isDisabled())) throw new Error("resend button should wait");
  await page.unroute(OTP);
  // The browser itself logs the refused (429) request; that's the point of this step.
  problems = problems.filter((p) => !/429|rate limit/i.test(p));
});

await step("sign-in-i-already-have-a-code", async () => {
  await go("/login");
  await typeEmail(`have-${run}@cuadrix-test.local`);
  await tap(/Ya tengo un código/);
  await see("Enviamos un código a");
  await page.getByLabel("Código").waitFor();
});

await step("sign-in-second-request-uses-first-code", async () => {
  await go("/login");
  await fakeOtp(200, {});
  await typeEmail(`twice-${run}@cuadrix-test.local`);
  await tap(/Enviar código/);
  await see("Enviar otro código en");
  await tap(/Cambiar/);
  await tap(/Enviar código/);
  await see("Ya te enviamos un código hace poco");
  await page.unroute(OTP);
  await page.evaluate(() => localStorage.clear());
});

await step("sign-in-with-code-link", async () => {
  const created = await admin("users", { method: "POST", body: { email: EMAIL, email_confirm: true } });
  ownerId = created.id ?? created.user?.id;
  await go(`/auth/callback?token_hash=${await signInToken(EMAIL)}&type=magiclink`);
  await page.waitForURL(/onboarding|home/);
});

await step("onboarding", async () => {
  await page.fill("#name", "Rivera Painting TEST");
  await page.fill("#owner_name", "Miguel Prueba");
  await page.fill("#phone", "(914) 555-0100");
  // Nothing is picked for them, and the list stays closed until they open it.
  if (await page.getByTestId("trades-list").isVisible()) throw new Error("the trades list should start closed");
  await tap(/Guardar y seguir/);
  await takenTo("trades-box");
  await page.getByTestId("trades-open").click();
  const names = await page.getByTestId("trades-list").locator("label").allInnerTexts();
  const az = [...names.slice(0, -1)].sort(new Intl.Collator("es").compare);
  if (names.at(-1) !== "Otro" || names.slice(0, -1).join() !== az.join()) throw new Error("the trades should read A to Z, with Otro last");
  if (!names.includes("Mudanzas")) throw new Error("moving company is missing from the trades");
  await page.locator('input[name="trades"][value="painting"]').check();
  await shot("trades-open", true);
  await page.getByTestId("trades-done").click();
  if ((await page.inputValue("#trades-box")) !== "Pintura") throw new Error("the box should show the trade");
  await tap(/Guardar y seguir/);
  await page.waitForURL(/\/home/);
  await see("Miguel");
});

// A new owner's Home: only the first steps, no empty cards.
await step("first-steps-on-a-new-home", async () => {
  await page.getByTestId("first-steps").waitFor();
  await page.getByTestId("first-customer").waitFor();
  await page.getByTestId("first-install").waitFor();
  for (const id of ["home-refer", "home-schedule"]) if (await page.getByTestId(id).count()) throw new Error(`${id} should wait until later`);
  await page.getByTestId("first-install").click();
  await page.waitForURL(/\/learn\/install/);
  await see("Agregar a pantalla de inicio");
});

await step("lesson-one-step-at-a-time", async () => {
  await go("/learn/customer");
  await see("Abajo, toca “Clientes”");
  const spoken = [];
  const heard = (r) => { if (r.url().endsWith("/api/speak")) spoken.push(JSON.parse(r.postData()).text); };
  page.on("request", heard);
  await page.getByTestId("lesson-listen").click();
  for (let i = 0; i < 3; i++) {
    await page.getByTestId("lesson-next").click();
    await page.waitForTimeout(400);
    if (!(await page.locator('[data-testid="lesson"] img').first().evaluate((i) => i.complete && i.naturalWidth > 0))) throw new Error("picture missing");
  }
  page.off("request", heard);
  if (spoken.length !== 4) throw new Error(`said ${spoken.length} of 4 steps: ${spoken}`);
  await page.getByTestId("lesson-do").click();
  await page.waitForURL(/\/customers\/new/);
});

await step("help-opens-the-lessons", async () => {
  await go("/home");
  await page.getByTestId("help-button").click();
  await page.locator("dialog[open]").getByTestId("help-learn").click();
  await page.waitForURL(/\/learn$/);
  await see("Haz un estimado hablando");
  await shot("lessons-in-groups");
  // Every lesson in every group opens with its picture.
  for (const g of await page.locator('[data-testid="lessons"] summary').all()) await g.click();
  await shot("lessons-open");
  const lessons = await page.locator('[data-testid="lessons"] details a').evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  if (lessons.length < 20) throw new Error(`only ${lessons.length} lessons in Help`);
  await page.locator('[data-testid="lessons"] a[href="/learn/schedule"]').click();
  await page.waitForURL(/\/learn\/schedule$/);
  await see("Agenda un trabajo");
  await page.waitForFunction(() => { const i = document.querySelector('[data-testid="lesson"] img'); return i?.complete && i.naturalWidth > 0; });
});

// The hands-on first steps: every screen is the real one, and each save goes straight to the next pointer.
for (const [lang, w] of Object.entries({
  es: { talk: /Hablar/, build: /Armar estimado/, save: /^Guardar$/, copy: /Copiar mensaje/, say: "Toca “Hablar” y di tu nombre y tu teléfono." },
  en: { talk: /Talk/, build: /Build estimate/, save: /^Save$/, copy: /Copy message/, say: "Tap “Talk” and say your own name and phone number." },
})) await step(`first-steps-hands-on-${lang}`, async () => {
  const phase = (p, ms = 20000) => page.locator(`[data-testid="guide"][data-phase="${p}"]`).waitFor({ timeout: ms })
    .catch(async () => { throw new Error(`pointer should be at ${p}, is at ${await page.getByTestId("guide").getAttribute("data-phase").catch(() => "nothing")}`); });
  /** The circle is around this button, and the whole button can be seen. */
  const circled = async (name) => {
    await page.waitForFunction((n) => {
      const r = document.querySelector('[data-testid="guide-ring"]')?.getBoundingClientRect();
      const b = document.querySelector(`[data-guide="${n}"]`)?.getBoundingClientRect();
      return r?.height && b && Math.abs(r.top + 5 - b.top) < 3 && Math.abs(r.left + 5 - b.left) < 3;
    }, name, { timeout: 8000 }).catch(() => { throw new Error(`${name} isn't circled`); });
    await page.waitForTimeout(600); // the page glides there
  };
  const spoken = [];
  const heard = (r) => { if (r.url().endsWith("/api/speak")) spoken.push(JSON.parse(r.postData()).text); };
  page.on("request", heard);
  const talk = async () => {
    await circled("talk");
    await page.locator('[data-guide="talk"]').click();
    await phase("listening");
    await page.waitForTimeout(1200);
    await page.locator('[data-guide="talk"]').click();
  };
  await ctx.addCookies([{ name: "lang", value: lang, url: BASE }]);
  await go("/home");
  // A slow phone, and every pointer it shows, even for a moment.
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  await page.evaluate(() => {
    window.__pointers = [];
    const note = () => {
      const p = document.querySelector('[data-testid="guide"]')?.dataset.phase;
      if (p && p !== window.__pointers.at(-1)) window.__pointers.push(p);
    };
    new MutationObserver(note).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-phase"] });
  });
  if (lang === "es") await page.getByTestId("first-customer").click();
  else {
    // From the start: the business first, and saving it goes straight on.
    await page.getByTestId("first-business").click();
    await phase("business");
    await page.locator('[data-guide="save"]').click();
  }
  await page.waitForURL(/\/customers\/new\?guia=1$/);
  await phase("customerTalk");
  await circled("talk");
  await shot(`hands-on-1-${lang}`, true);
  await talk();
  await phase("customerSave");
  if (!(await page.inputValue("#name"))) throw new Error("the name wasn't written down");
  // Half an address: the full ones it could be are offered first.
  await page.getByRole("option", { name: "12 Main Street, White Plains, NY 10601" }).click();
  await page.getByTestId("guide-show").click();
  await circled("save");
  await shot(`hands-on-2-${lang}`, true);
  await page.locator('[data-guide="save"]').click();
  // Never back on Home until the end.
  await page.waitForURL(/\/estimates\/new\?customer=[0-9a-f-]{36}&guia=1$/);
  const who = new URL(page.url()).searchParams.get("customer");
  await phase("jobTalk");
  await circled("talk");
  // This phone has a microphone: it never says to type instead.
  const pointers = await page.evaluate(() => window.__pointers);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  if (!pointers?.includes("customerTalk") || pointers.some((p) => /Type$/.test(p))) throw new Error(`pointers so far: ${pointers}`);
  await shot(`hands-on-3-${lang}`, true);
  await talk();
  await phase("build");
  await circled("build");
  await shot(`hands-on-4-${lang}`, true);
  await page.locator('[data-guide="build"]').click();
  await page.locator('[data-testid="guide"]:is([data-phase="price"], [data-phase="estimateSave"], [data-phase="question"])').waitFor({ timeout: 20000 });
  if (await page.locator('[data-phase="question"]').count()) await page.getByTestId("ai-question").getByRole("button").last().click();
  for (let i = 0; i < 12 && (await page.locator('[data-phase="price"]').count()); i++) {
    const boxes = page.locator('input[id^="p-"]');
    for (let n = 0; n < (await boxes.count()); n++) if (!(await boxes.nth(n).inputValue())) { await boxes.nth(n).fill("25"); await boxes.nth(n).blur(); break; }
    await page.waitForTimeout(200);
  }
  await phase("estimateSave");
  await page.getByTestId("guide-show").click();
  await circled("save");
  await shot(`hands-on-5-${lang}`, true);
  await page.locator('[data-guide="save"]').click();
  await page.waitForURL(/\/estimates\/[0-9a-f-]{36}\?guia=1$/);
  const made = new URL(page.url()).pathname.split("/").pop();
  await phase("send");
  await circled("send");
  await shot(`hands-on-6-${lang}`, true);
  if (lang === "es") {
    await unfold("share-more");
    await tap(w.copy);
  } else if (process.env.MOCK_TWILIO) {
    // From the Cuadrix number: "accepted" is not "arrived", and the owner is told which number it went to.
    const twilioSays = async (MessageStatus, extra = {}) => {
      const { sid } = (await (await fetch(`${process.env.MOCK_TWILIO}/sent`)).json()).at(-1);
      const url = `${BASE}/api/twilio/status`;
      const params = { MessageSid: sid, MessageStatus, ...extra };
      const data = Object.keys(params).sort().reduce((acc, k) => acc + k + params[k], url);
      const signature = createHmac("sha1", process.env.TWILIO_AUTH_TOKEN || "test-token").update(data).digest("base64");
      const res = await fetch(url, { method: "POST", headers: { "x-twilio-signature": signature, "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params) });
      if (!res.ok) throw new Error(`status webhook answered ${res.status}`);
    };
    await page.locator('[data-guide="send"]').click();
    await page.getByTestId("delivery-waiting").waitFor();
    if (await page.getByTestId("first-steps-done").count()) throw new Error("it can't be finished before it arrived");
    await shot("hands-on-waiting-en", true);
    await twilioSays("undelivered", { ErrorCode: "63024" });
    // Without touching anything.
    await page.getByTestId("delivery-failed").waitFor({ timeout: 15000 });
    await shot("hands-on-failed-en", true);
    await page.getByRole("link", { name: "Fix the number" }).click();
    await page.waitForURL(/\/edit\?estimate=/);
    await page.fill("#phone", "(914) 555-0177");
    await tap(/^Save$/);
    await page.waitForURL(/\/estimates\/[0-9a-f-]{36}\?guia=1$/);
    await phase("send");
    await circled("send");
    await page.locator('[data-guide="send"]').click();
    await page.getByTestId("delivery-waiting").getByText("(914) 555-0177").waitFor();
    await twilioSays("delivered");
    // This customer isn't the owner, so they're told how to practice the signing.
    await page.getByTestId("first-steps-done").getByText("the customer has to be you").waitFor({ timeout: 15000 });
  }
  await page.getByTestId("first-steps-done").waitFor({ timeout: 15000 });
  if (await page.getByTestId("guide").count()) throw new Error("the pointers should be gone once it's sent");
  await shot(`hands-on-done-${lang}`, true);
  if (lang === "en") {
    // The link from WhatsApp opens where the owner is signed in. It's not them: they can't sign, and see why first.
    const [{ public_token: link }] = await admin(`estimates?id=eq.${made}&select=public_token`, { rest: true });
    await go(`/e/${link}`);
    await page.getByTestId("owner-cant-sign").waitFor();
    if (await page.locator('button[value="accept"]').isEnabled()) throw new Error("the business could sign for a customer");
    await shot("cant-sign-for-a-customer", true);
    // To themselves (the business's own number): they sign it like the customer does, and go back.
    const [{ phone: mine }] = await admin(`businesses?select=phone&id=eq.${(await admin(`estimates?id=eq.${made}&select=business_id`, { rest: true }))[0].business_id}`, { rest: true });
    await admin(`customers?id=eq.${who}`, { method: "PATCH", rest: true, body: { phone: mine } });
    await go(`/estimates/${made}?guia=1`);
    await page.getByTestId("first-steps-done").getByRole("link", { name: "Open WhatsApp" }).waitFor();
    await shot("tutorial-be-the-customer", true);
    await page.getByTestId("first-steps-done").getByRole("link", { name: "See it here as the customer" }).click();
    await page.getByTestId("practice-note").waitFor();
    await page.fill("#name", "Practice Owner");
    await page.check('input[name="consent"]');
    await shot("practice-sign", true);
    await page.locator('button[value="accept"]').click();
    await page.getByTestId("practice-note").getByText("Done.").waitFor();
    await shot("practice-signed", true);
    await page.getByRole("link", { name: "Back to Cuadrix" }).click();
    // Signed: on to getting paid, without Home in between.
    await page.waitForURL(/\/estimates\/[0-9a-f-]{36}\?guia=1$/);
    await phase("bill");
    await circled("bill");
    await shot("tutorial-paid-1", true);
    await page.locator('[data-guide="bill"]').click();
    await page.waitForURL(/\/invoices\/[0-9a-f-]{36}\?guia=1$/);
    await phase("invoiceSee");
    await circled("see");
    await shot("tutorial-paid-2", true);
    await page.locator('[data-guide="see"]').click();
    await page.getByTestId("practice-note").waitFor();
    await shot("tutorial-paid-3", true);
    await page.getByRole("link", { name: "Back to Cuadrix" }).click();
    await phase("pay");
    await circled("pay");
    await shot("tutorial-paid-4", true);
    await page.locator('[data-guide="pay"]').click();
    await page.waitForURL(/\/team\?guia=1$/);
    await phase("crewName");
    await page.fill("#crew-name", "Helper TEST");
    await page.locator("#crew-name").blur();
    await phase("crewAdd");
    await page.getByTestId("guide-show").click().catch(() => {});
    await circled("save");
    await shot("tutorial-crew", true);
    await page.locator('[data-guide="save"]').click();
    await page.waitForURL(new RegExp(`/schedule/new\\?estimate=${made}&guia=1$`));
    await phase("jobDay");
    await shot("tutorial-schedule-1", true);
    await page.fill("#day", new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10));
    await page.locator("#day").blur();
    await phase("jobSave");
    await page.locator("label", { hasText: "Helper TEST" }).click();
    await shot("tutorial-schedule-2", true);
    await page.locator('[data-guide="save"]').click();
    await page.waitForURL(/\/learn\?fin=1$/);
    await page.getByTestId("tutorial-end").getByText("works on a computer too").waitFor();
    if (await page.locator('[data-testid="tutorial"] a:not([data-state="done"])').count()) throw new Error("a finished chapter isn't checked off");
    await shot("tutorial-end");
    await page.getByTestId("tutorial-end").getByRole("link", { name: "Go to Home" }).click();
    await page.waitForURL(/\/home$/);
    await page.getByTestId("home-refer").waitFor();
    if (await page.getByTestId("first-steps").count()) throw new Error("the finished tutorial should leave Home");
    // Any of them again, from Help.
    await go("/learn");
    await page.getByTestId("first-crew").click();
    await phase("crewName");
    // A fresh start for the steps after this one.
    const [{ business_id: biz }] = await admin(`estimates?id=eq.${made}&select=business_id`, { rest: true });
    for (const t of ["jobs", "invoices", "crew_members", "business_prefs"]) await admin(`${t}?business_id=eq.${biz}`, { method: "DELETE", rest: true });
  }
  page.off("request", heard);
  const first = spoken[lang === "en" ? 1 : 0];
  if (first !== w.say) throw new Error(`said first: ${first}`);
  // Nothing is said over an open microphone, and the save pointer leaves the talking to the form.
  if (spoken.some((s) => /escucho|I'm listening|Revisa que esté bien|Check that it/.test(s))) throw new Error(`said too much: ${spoken.join(" | ")}`);
  // A fresh start for the steps after this one.
  await admin(`estimates?id=eq.${made}`, { method: "DELETE", rest: true });
  await admin(`customers?id=eq.${who}`, { method: "DELETE", rest: true });
  await page.evaluate(() => localStorage.clear());
  await ctx.addCookies([{ name: "lang", value: "es", url: BASE }]);
});

await step("trade-symbol-by-the-name", async () => {
  // No logo yet: the owner's own trade, never the Cuadrix leaf.
  await go("/home");
  await page.locator('header [data-symbol="painting"] svg').waitFor({ timeout: 10000 });
  await shot("trade-symbol-by-the-name");
});

await step("logo-upload", async () => {
  await go("/settings");
  await unfold("settings-business");
  await see("Tu logo");
  // A made-up 900×300 logo, like a picture from the phone's photos.
  const dataUrl = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 900; c.height = 300;
    const x = c.getContext("2d");
    x.fillStyle = "#1d4ed8"; x.fillRect(0, 0, 900, 300);
    x.fillStyle = "#fff"; x.font = "bold 120px sans-serif"; x.fillText("RIVERA", 120, 200);
    return c.toDataURL("image/png");
  });
  await page.locator('[data-testid="logo-input"]').setInputFiles({
    name: "logo.png", mimeType: "image/png", buffer: Buffer.from(dataUrl.split(",")[1], "base64"),
  });
  await see("Logo guardado");
  await page.locator("header img").first().waitFor({ timeout: 10000 });
  await see("Rivera Painting TEST");
});

const openCustomer = async (name) => {
  await go("/customers");
  await page.locator('main a[href^="/customers/"]:visible', { hasText: name }).first().click();
  await page.waitForURL(/\/customers\/[0-9a-f-]{36}$/);
};
/** Saving the only estimate goes back to the first steps, with sending it next. Opens it from there. */
const openFirstEstimate = async (state = "todo") => {
  await page.waitForURL(/\/home\?saved=estimate$/);
  // Not done until it's answered: it opens where the owner left it.
  await page.locator(`[data-testid="first-estimate"][data-state="${state}"]`).waitFor();
  if (await page.getByTestId("unfinished-estimates").count()) throw new Error("the saved estimate still shows as unfinished");
  await shot("first-steps-send-next", true);
  await page.getByTestId("first-estimate").click();
  await page.waitForURL(/\/estimates\/[0-9a-f-]{36}\?guia=1$/);
  await page.locator('[data-testid="guide"][data-phase="send"]').waitFor();
  const estimate = new URL(page.url()).pathname;
  if (state === "skipped") return go(estimate);
  // The list of steps is one tap away, and so is coming back.
  await page.getByTestId("guide-list").click();
  await page.waitForURL(/\/learn$/);
  await page.getByTestId("tutorial").getByTestId("first-estimate").click();
  await page.locator('[data-testid="guide"][data-phase="send"]').waitFor();
  // Skip goes on to another screen, and the list remembers it.
  await page.getByTestId("guide-skip").click();
  await page.waitForURL(/\/team\?guia=1$/);
  await page.getByTestId("guide-skip").click();
  await page.waitForURL(/\/schedule\/new\?guia=1$/);
  await go("/learn");
  await page.locator('[data-testid="first-crew"][data-state="skipped"]').waitFor();
  await shot("tutorial-list");
  await go(estimate);
};

await step("add-customer-1", async () => {
  await go("/customers/new");
  await page.fill("#name", "Jane Testcustomer");
  await page.fill("#phone", "(914) 555-0111");
  // Address suggestions: type part of it, tap the full address with ZIP.
  await page.locator("#address").pressSequentially("12 Main", { delay: 30 });
  await page.getByRole("option", { name: "12 Main Street, White Plains, NY 10601" }).click();
  if ((await page.inputValue("#address")) !== "12 Main Street, White Plains, NY 10601") throw new Error("address suggestion not filled in");
  await page.fill("#email", "jane@example.com");
  await page.locator('label:has(input[name="source"][value="referral"])').click();
  await page.fill("#notes", "Prefers mornings");
  await tap(/^Guardar$/);
  // The first customer is a first step: back to the list, with the next step ready.
  await page.waitForURL(/\/home$/);
  await page.locator('[data-testid="first-customer"][data-state="done"]').waitFor();
  await page.getByTestId("first-estimate").waitFor();
  await page.screenshot({ path: new URL("./shots/first-steps-next.png", import.meta.url).pathname });
  await openCustomer("Jane Testcustomer");
  customerA = page.url().split("/").pop();
  await see("Contratos con este cliente");
});

await step("add-customer-2-spanish", async () => {
  await go("/customers/new");
  await page.fill("#name", "José Prueba");
  await page.fill("#phone", "(914) 555-0122");
  await page.locator('label:has(input[name="language"][value="es"])').click();
  await page.locator('label:has(input[name="source"][value="facebook"])').click();
  await tap(/^Guardar$/);
  // No estimate yet, so still on the first steps.
  await page.waitForURL(/\/home$/);
  await openCustomer("José Prueba");
  customerB = page.url().split("/").pop();
});

await step("broken-customer-link-shows-not-found", async () => {
  const res = await page.goto(BASE + "/customers/not-a-real-id");
  expectNotFound = true;
  // Owner screens stream (loading.tsx), so the response may already be 200
  // when "not found" is known. Then the not-found page is shown inside the app.
  if (![200, 404].includes(res.status())) throw new Error(`expected the not-found page, got ${res.status()}`);
  await see("No encontramos esto en esta cuenta");
  await page.getByRole("link", { name: "Ir al inicio" }).waitFor();
});

await step("customers-list-and-search", async () => {
  await go("/customers");
  await see("Jane Testcustomer");
  await see("José Prueba");
  const search = page.locator('input[type="search"], input[name="q"]').first();
  if (await search.count()) {
    await search.fill("Jane");
    await search.press("Enter");
    await page.waitForLoadState("networkidle");
    await see("Jane Testcustomer");
  }
});

await step("customer-note", async () => {
  await go(`/customers/${customerA}`);
  const box = page.getByPlaceholder(/Llamó/).first();
  await box.fill("Llamó, quiere empezar en enero");
  await tap(/Agregar nota|Guardar/);
  await see("Llamó, quiere empezar en enero");
  await page.reload({ waitUntil: "networkidle" });
  await see("Llamó, quiere empezar en enero");
});

await step("estimate-tax-from-zip", async () => {
  const tax = (want) => page.waitForFunction((w) => document.querySelector("#tax_percent")?.value === w, want, { timeout: 5000 });
  await go("/estimates/new");
  await page.selectOption("#customer_id", customerA);
  await tax("8.375");
  // José has no address: blank with a ZIP box, not Jane's tax.
  await page.selectOption("#customer_id", customerB);
  await tax("");
  await see("Falta el código postal para el impuesto");
  await unfold("estimate-extras");
  await see("Aún no hay impuesto");
  await page.locator("#job_zip").scrollIntoViewIfNeeded();
  await page.screenshot({ path: new URL("./shots/tax-no-zip.png", import.meta.url).pathname });
  await page.fill("#job_zip", "10701");
  await tax("8.875");
  await see("Yonkers, NY");
  await page.screenshot({ path: new URL("./shots/tax-job-zip.png", import.meta.url).pathname });
  // A tax the owner typed is kept.
  await page.fill("#tax_percent", "5");
  await page.fill("#job_zip", "10601");
  await see("Usar 8.375%");
  await tax("5");
});

// A tap on the tabs or the back arrow must not lose an estimate that isn't saved.
await step("unfinished-estimate-stays", async () => {
  const again = (p) => page.goto(BASE + p, { waitUntil: "networkidle" });
  const sheet = page.getByTestId("leave-estimate");
  const tab = (name) => page.locator("nav.fixed").getByRole("link", { name }).evaluate((a) => a.click()); // the dev badge covers the first tab
  await go("/estimates/new");
  // Nothing filled in yet: leaving doesn't ask.
  await page.selectOption("#customer_id", customerA);
  await tab(/Inicio/);
  await page.waitForURL(/\/home$/);
  if (await page.getByTestId("unfinished-estimates").count()) throw new Error("kept an empty estimate");

  await go("/estimates/new");
  await page.selectOption("#customer_id", customerA);
  await page.fill("#ai-text", "pintar la sala SIN TERMINAR");
  await page.fill("#title", "Sala SIN TERMINAR");
  await page.locator('[id^="d-"]').first().fill("Pintar la sala");
  await page.locator('input[id^="p-"]').first().fill("450");
  await unfold("estimate-extras");
  await page.fill("#valid_until", "2030-01-15");
  await page.fill("#notes", "llave con el vecino");
  await page.getByTestId("kept-on-phone").waitFor();
  // The tab asks and stays.
  await tab(/Clientes/);
  await sheet.waitFor();
  await shot("leave-estimate");
  await sheet.getByRole("button", { name: /Seguir trabajando/ }).click();
  if (!/\/estimates\/new/.test(page.url()) || (await page.inputValue("#title")) !== "Sala SIN TERMINAR") throw new Error("the tap closed the estimate");
  // Same for the back arrow and Cancelar.
  await page.getByRole("link", { name: "Atrás" }).first().click();
  await sheet.getByRole("button", { name: /Seguir trabajando/ }).click();
  await tap(/^Cancelar$/);
  await sheet.getByRole("button", { name: /terminarlo después/ }).click();
  await page.waitForURL(/\/estimates$/);
  await page.getByTestId("unfinished-estimates").getByText("Sala SIN TERMINAR").first().waitFor();
  await shot("unfinished-in-list");
  await again("/home");
  await page.getByTestId("unfinished-estimates").getByRole("link", { name: "Seguir" }).click();
  await page.getByTestId("estimate-restored").waitFor();
  const back = async () => {
    const got = await Promise.all(["#customer_id", "#title", "#ai-text", "#valid_until", "#notes"].map((s) => page.inputValue(s)));
    const price = await page.locator('input[id^="p-"]').first().inputValue();
    if (JSON.stringify([...got, price]) !== JSON.stringify([customerA, "Sala SIN TERMINAR", "pintar la sala SIN TERMINAR", "2030-01-15", "llave con el vecino", "450"])) throw new Error(`came back different: ${got} ${price}`);
  };
  await back();
  // The phone closes the app, and the owner opens a new estimate: it's there.
  await again("/estimates/new");
  await page.getByTestId("estimate-restored").waitFor();
  await back();
  await shot("estimate-restored");
  // Changing the app's language keeps it too.
  await page.getByRole("button", { name: "EN", exact: true }).first().click();
  await see("Here's the estimate you didn't finish");
  await back();
  await tab(/Customers/);
  await see("This estimate isn't finished");
  await shot("leave-estimate-english");
  await sheet.getByRole("button", { name: /Keep working/ }).click();
  await page.getByRole("button", { name: "ES", exact: true }).first().click();
  await see("Aquí está el estimado");
  // Another estimate can be started without losing this one.
  await page.getByRole("button", { name: /Empezar otro/ }).click();
  if (await page.inputValue("#title")) throw new Error("the other estimate isn't empty");
  await page.fill("#title", "Otro TEST");
  await page.getByTestId("kept-on-phone").waitFor();
  await tap(/^Cancelar$/);
  await sheet.getByRole("button", { name: /Borrar este estimado/ }).click();
  await page.waitForURL(/\/estimates$/);
  await page.getByTestId("unfinished-estimates").getByRole("link", { name: "Seguir" }).click();
  await page.getByTestId("estimate-restored").waitFor();
  await back();
  // A refused save keeps it; a good save clears it from the phone.
  await page.locator('input[id^="p-"]').first().fill("");
  await tap(/^Guardar$/);
  await see("Falta el precio");
  await again("/estimates/new");
  await page.getByTestId("estimate-restored").waitFor();
  await page.locator('input[id^="p-"]').first().fill("450");
  await tap(/^Guardar$/);
  await openFirstEstimate();
  const id = page.url().split("/").pop();
  if (await page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith("cuadrix-estimate-draft:")))) throw new Error("a saved estimate is still kept as unfinished");

  // Changes to a saved estimate are kept the same way.
  await again(`/estimates/${id}/edit`);
  await page.waitForTimeout(500);
  if (await page.getByTestId("estimate-restored").count()) throw new Error("nothing was changed yet");
  await page.fill("#title", "Sala CAMBIADA");
  await page.getByTestId("kept-on-phone").waitFor();
  await again(`/estimates/${id}/edit`);
  await page.getByTestId("estimate-restored").waitFor();
  if ((await page.inputValue("#title")) !== "Sala CAMBIADA") throw new Error("the change was lost");
  await page.getByRole("button", { name: /volver a lo guardado/ }).click();
  if ((await page.inputValue("#title")) !== "Sala SIN TERMINAR") throw new Error("didn't go back to the saved version");
  await admin(`estimates?id=eq.${id}`, { method: "DELETE", rest: true });
});

// A translator conversation is kept even when nothing else was filled in.
await step("unfinished-conversation-stays", async () => {
  await go("/estimates/new");
  await page.selectOption("#customer_id", customerA);
  await page.fill("#title","x"); await page.getByTestId("kept-on-phone").waitFor();
  const put = () => page.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith("cuadrix-estimate-draft:"));
    const d = JSON.parse(localStorage[k]); d.form.title = ""; const c = k.replace("cuadrix-estimate-draft:", "cuadrix-visit-conversation:");
    window.addEventListener("pagehide", () => { localStorage[k] = JSON.stringify(d); localStorage[c] = JSON.stringify({ lines: [{ id: 1, who: "customer", text: "I want the hall", translation: "Quiero el pasillo", state: "done" }], summary: null }); }); });
  await put();
  for (let n = 0; n < 2; n++) {
    await page.goto(BASE + "/estimates/new", { waitUntil: "networkidle" });
    await see("Quiero el pasillo");
  }
  await page.locator("nav.fixed").getByRole("link", { name: /Clientes/ }).click();
  await page.getByTestId("leave-estimate").getByRole("button", { name: /Borrar/ }).click();
  await page.waitForURL(/customers$/);
  if (await page.evaluate(() => Object.keys(localStorage).some((k) => /estimate-draft:|visit-conversation:/.test(k)))) throw new Error("deleted, but still on the phone");
});

await step("own-item-add", async () => {
  await go("/settings/prices");
  const box = page.locator("#pack-painting");
  await box.locator('input[name="new_painting_name"]').fill("Masilla TEST");
  await box.locator('input[name="new_painting_unit"]').fill("tubo");
  await box.locator('input[name="new_painting_price"]').fill("8.99");
  await box.getByRole("button", { name: /Agregar$/ }).click();
  await page.waitForURL(/custom=added/);
  await see("Agregado");
  await page.reload({ waitUntil: "networkidle" });
  if ((await page.locator('#pack-painting input[value="Masilla TEST"]').count()) !== 1) throw new Error("own item not kept after reload");
});

await step("own-item-in-calculator", async () => {
  await go(`/estimates/new?customer=${customerA}`);
  await tap(/Calcular materiales/);
  await page.getByRole("tab", { name: "Pintura" }).click();
  await page.getByLabel(/Masilla TEST/).fill("3");
  await see("26.97");
  await tap(/Agregar al estimado/);
  const lines = await page.locator('[id^="d-"]').evaluateAll((els) => els.map((e) => e.value));
  if (!lines.includes("Masilla TEST (tubo)")) throw new Error("own item not on the estimate");
});

// Stand-in for the phone's own voice: keeps what it was asked to say and "finishes" after a while.
// The silent word that unlocks the voice on iPhones (volume 0) isn't counted.
const fakeVoice = (on) => on.addInitScript(() => {
  window.__said = [];
  let timer = 0;
  const fake = {
    speak(u) {
      if (u.volume === 0) return;
      u.onstart?.();
      window.__said.push(u.text);
      timer = setTimeout(() => u.onend?.(), window.__voiceMs ?? 1500);
    },
    cancel() { clearTimeout(timer); window.__cut = (window.__cut ?? 0) + 1; },
    getVoices: () => [], speaking: false, pending: false,
  };
  Object.defineProperty(window, "speechSynthesis", { value: fake, configurable: true });
  // The natural voice from /api/speak: the stand-in's "mp3" says which voice reads which words.
  const pause = HTMLMediaElement.prototype.pause;
  let playing = 0;
  HTMLMediaElement.prototype.play = async function () {
    if (!this.src.startsWith("blob:")) return;
    this.onerror = null; // it isn't real sound
    const words = await (await fetch(this.src)).text();
    if (!words.startsWith("ID3")) return; // the silent sound that unlocks the player
    window.__said.push(words);
    playing = setTimeout(() => this.onended?.(), window.__voiceMs ?? 1500);
  };
  HTMLMediaElement.prototype.pause = function () {
    clearTimeout(playing);
    window.__cut = (window.__cut ?? 0) + 1;
    pause.call(this);
  };
});
const said = (on, text, ms = 15000) => on.waitForFunction((t) => window.__said?.some((s) => (typeof t === "string" ? s.includes(t) : new RegExp(t.re).test(s))), text instanceof RegExp ? { re: text.source } : text, { timeout: ms })
  .catch(() => { throw new Error(`never said out loud: "${text}"`); });

await step("customer-translator-at-visit", async () => {
  await fakeVoice(page);
  await go(`/estimates/new?customer=${customerA}`);
  const box = page.getByTestId("conversation");
  await unfold("conversation");
  await box.getByRole("button", { name: /Empezar/ }).click();
  // The fake microphone beeps; each piece comes back heard and translated.
  // Its short, regular beeps never pause long enough, so each piece runs the full 10 seconds.
  await see("[ES] I want the living room", page, 30000);
  await see("[EN] Sí, también", page, 30000);
  // Both sides are said out loud: the customer's words for the owner and the owner's for the customer.
  await said(page, /-es: \[ES\] I want the living room/);
  await said(page, /-en: \[EN\] Sí, también/);
  // The test phone is an iPhone, which closes the microphone to talk: it must be listening again after.
  const before = await box.getByTestId("conversation-lines").locator("> div").count();
  await page.waitForFunction((n) => document.querySelectorAll('[data-testid="conversation-lines"] > div').length > n, before, { timeout: 40000 })
    .catch(() => { throw new Error("stopped listening after speaking"); });
  await box.getByRole("button", { name: /Pausar/ }).click();
  await page.waitForFunction(() => !document.querySelector('[data-testid="conversation-lines"]')?.innerText.includes("Traduciendo"), null, { timeout: 15000 });
  await page.waitForFunction(() => !document.querySelector('[data-testid="say-again"]').disabled, null, { timeout: 15000 });
  const count = await page.evaluate(() => window.__said.length);
  await page.getByTestId("say-again").click();
  await page.waitForFunction((n) => window.__said.length === n + 1, count, { timeout: 5000 }).catch(() => { throw new Error("Repetir didn't say it again"); });
  await shot("translator-voice-on");
  // Voice off: cuts what's being said, and stays off after a reload.
  await page.getByTestId("voice-switch").click();
  await see("Sin voz");
  if (!(await page.evaluate(() => window.__cut))) throw new Error("voice off didn't cut the voice");
  await page.reload({ waitUntil: "networkidle" });
  await see("Sin voz");
  await page.getByTestId("voice-switch").click();
  await see("Con voz");
  await box.getByRole("button", { name: /Hacer la lista/ }).click();
  await see("Sala en gris claro TEST");
  await see("¿Cuántos pies mide la sala?");
  await box.getByRole("button", { name: /Usar para armar/ }).click();
  await page.waitForFunction(() => document.querySelector("#ai-text")?.value.includes("molduras blancas TEST"), null, { timeout: 5000 })
    .catch(() => { throw new Error("job didn't reach the voice box"); });
  if (!(await page.inputValue("#notes")).includes("Lo que pidió el cliente:\n• Sala en gris claro TEST")) throw new Error("checklist didn't reach the private notes");
  // It survives a reload, until the owner clears it.
  await page.reload({ waitUntil: "networkidle" });
  await see("Sala en gris claro TEST");
  await box.getByRole("button", { name: /Borrar conversación/ }).click();
  await page.reload({ waitUntil: "networkidle" });
  if ((await page.innerText("body")).includes("Sala en gris claro TEST")) throw new Error("cleared conversation came back");
});

// The same translator from Home, with no estimate and no customer chosen.
await step("translator-from-home", async () => {
  await go("/home");
  await forgetDrafts();
  await shot("home-with-translator", true);
  await page.getByTestId("home-translator").click();
  await page.waitForURL(/\/translator$/);
  const box = page.getByTestId("conversation");
  await box.getByRole("button", { name: /Empezar/ }).waitFor();
  await shot("translator-alone", true);
  await box.getByRole("button", { name: /Empezar/ }).click();
  await see("[ES] I want the living room", page, 30000);
  await see("[EN] Sí, también", page, 30000);
  await said(page, /-es: \[ES\] I want the living room/);
  await box.getByRole("button", { name: /Pausar/ }).click();
  await page.waitForFunction(() => !document.querySelector('[data-testid="conversation-lines"]')?.innerText.includes("Traduciendo"), null, { timeout: 15000 });
  // Leaving and coming back doesn't lose it.
  await go("/home");
  await go("/translator");
  await see("[ES] I want the living room");
  await box.getByRole("button", { name: /Hacer la lista/ }).click();
  await see("Sala en gris claro TEST");
  await shot("translator-alone-list");
  // The list starts an estimate, and the translator is empty for the next customer.
  await box.getByRole("button", { name: /Usar para armar/ }).click();
  await page.waitForURL(/\/estimates\/new\?draft=/);
  await see("Escoge el cliente y toca Armar estimado");
  await page.waitForFunction(() => document.querySelector("#ai-text")?.value.includes("molduras blancas TEST"), null, { timeout: 5000 })
    .catch(() => { throw new Error("job didn't reach the voice box"); });
  if (!(await page.inputValue("#notes")).includes("Lo que pidió el cliente:\n• Sala en gris claro TEST")) throw new Error("list didn't reach the private notes");
  await shot("translator-to-estimate", true);
  await page.goto(`${BASE}/translator`, { waitUntil: "networkidle" });
  await box.getByRole("button", { name: /Empezar/ }).waitFor();
  if (await page.getByTestId("conversation-lines").count()) throw new Error("the last customer's conversation is still in the translator");
  await forgetDrafts();
});

// The way Michael uses it: the owner speaks English, the customer Spanish. And if the natural
// voice can't be made, the phone's own says it; if neither can, the screen says so.
await step("customer-translator-owner-speaks-english", async () => {
  await go("/home");
  await page.getByRole("button", { name: "EN" }).first().click();
  await see("Customers");
  await see("Customer translator");
  await shot("home-with-translator-english", true);
  await go("/translator");
  await see("put the phone between you and the customer");
  await shot("translator-alone-english", true);
  await go("/estimates/new");
  const box = page.getByTestId("conversation");
  const lines = [
    { text: "What color do you want", who: "owner", translation: "¿De qué color lo quiere?" },
    { text: "Blanco por favor", who: "customer", translation: "White, please." },
  ];
  await page.route("**/api/converse?*", (r) => {
    if (!r.request().url().endsWith("lang=en")) throw new Error("translator isn't in the app's language");
    const l = lines.shift();
    return r.fulfill({ json: { ok: true, ...(l ?? { text: "" }) } });
  });
  await unfold("conversation");
  await box.getByRole("button", { name: /Start/ }).click();
  await said(page, /-es: ¿De qué color lo quiere\?/, 30000);
  await said(page, /-en: White, please\./, 30000);
  await box.getByRole("button", { name: /Pause/ }).click();
  await page.unroute("**/api/converse?*");
  // A phone with the volume down looks like it's working: the hint stays after it stops talking.
  await page.waitForFunction(() => !document.querySelector('[data-testid="say-again"]').disabled, null, { timeout: 15000 });
  await see("turn the volume up while it talks");
  await shot("translator-volume-hint");
  // The natural voice is down: the phone's own voice reads it. A reload forgets the voices already made.
  await page.route("**/api/speak", (r) => r.fulfill({ status: 503 }));
  await page.reload({ waitUntil: "networkidle" });
  await page.getByTestId("say-again").click();
  await page.waitForFunction(() => window.__said.includes("White, please."), null, { timeout: 5000 })
    .catch(() => { throw new Error("the phone's own voice didn't step in"); });
  // Neither makes a sound: the screen says so.
  await page.evaluate(() => { window.speechSynthesis.speak = (u) => u.volume !== 0 && setTimeout(() => u.onerror?.(), 50); });
  await page.waitForFunction(() => !document.querySelector('[data-testid="say-again"]').disabled);
  await page.getByTestId("say-again").click();
  await see("The voice didn't play");
  await shot("translator-no-sound");
  await page.unroute("**/api/speak");
  problems = problems.filter((p) => !p.includes("503")); // the ones made here on purpose
  await box.getByRole("button", { name: /Clear conversation/ }).click();
  await go("/home");
  await page.getByRole("button", { name: "ES" }).first().click();
  await see("Clientes");
});

await step("translated-call", async () => {
  await go(`/customers/${customerA}`);
  await page.getByTestId("translated-call").click();
  const twoDevices = page.getByTestId("call-two-devices");
  if (!(await twoDevices.evaluate((d) => d.open))) await twoDevices.locator("summary").click();
  await see("Cómo se prepara");
  await see("Llamar");
  const box = page.getByTestId("conversation");
  await box.getByRole("button", { name: /Empezar/ }).click();
  await see("[ES] I want the living room", page, 30000);
  await see("[EN] Sí, también", page, 30000);
  // The owner's words are said out loud in the customer's language…
  await said(page, "[EN] Sí, también");
  // …the customer's aren't (the call would carry them back), and listening goes on afterwards.
  if (await page.evaluate(() => window.__said.some((t) => t.includes("[ES]")))) throw new Error("customer's line was spoken");
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="conversation-lines"] > div').length >= 4, null, { timeout: 40000 })
    .catch(() => { throw new Error("stopped listening after speaking"); });
  await box.getByRole("button", { name: /Pausar/ }).click();
  await box.getByRole("button", { name: /Borrar conversación/ }).click();
});

await step("voice-estimate-ai-draft", async () => {
  await go(`/estimates/new?customer=${customerA}`);
  await page.fill("#ai-text", "pintar dos cuartos de 12 por 14, mover muebles 150");
  await tap(/Armar estimado/);
  await see("Listo");
  // It says what it decided and asks nothing.
  await see("Dos manos de pintura");
  if (await page.getByTestId("ai-question").count()) throw new Error("asked a question it didn't need");
  await page.fill("#title", "Pintura interior TEST");
  // Every line needs a price before saving.
  const prices = page.locator('input[id^="p-"]');
  for (let i = 0; i < (await prices.count()); i++) {
    if (!(await prices.nth(i).inputValue())) await prices.nth(i).fill("25");
  }
  // The voice draft used the owner's own item, with their price.
  const drafted = await page.locator('[id^="d-"]').evaluateAll((els) => els.map((e) => e.value));
  if (!drafted.includes("Masilla TEST (tubo)")) throw new Error("voice draft skipped the owner's own item");
  await tap(/^Guardar$/);
  // Skipped in an earlier step, but it still opens where the owner left it.
  await openFirstEstimate("skipped");
  estimateId = page.url().split("/").pop();
  await see("Pintura interior TEST");
});

await step("first-steps-end-after-sending", async () => {
  await go(`/estimates/${estimateId}`);
  if (await page.getByTestId("first-steps-done").count()) throw new Error("not sent yet");
  await unfold("share-more");
  await tap(/Copiar mensaje con enlace/);
  await page.getByTestId("first-steps-done").waitFor();
  await page.waitForTimeout(400);
  if (!(await page.getByTestId("first-steps-done").evaluate((e) => { const b = e.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }))) throw new Error("the finish card is off the screen");
  await shot("first-steps-done", true);
  // Jane isn't the owner, so there's nothing for the owner to sign here.
  if (await page.getByTestId("first-steps-done").getByText("Verlo aquí como cliente").count()) throw new Error("offered to sign for a customer");
  await go("/home");
  await page.getByTestId("first-steps").waitFor();
  await page.getByTestId("home-refer").waitFor();
  await page.getByTestId("tutorial-hide").click();
  await page.getByTestId("first-steps").waitFor({ state: "detached" });
  // Later steps send it again from the start.
  await admin(`estimates?id=eq.${estimateId}`, { method: "PATCH", rest: true, body: { status: "draft", sent_at: null } });
});

// Sizes with no price, one question at most, and warnings that go away once fixed.
await step("line-price-units", async () => {
  await go(`/estimates/new?customer=${customerA}`);
  // The short list of what to say for a painter, read out loud on a tap.
  await fakeVoice(page);
  await page.reload({ waitUntil: "networkidle" });
  const tell = page.getByTestId("ai-tell");
  if (!(await tell.innerText()).includes("Quién compra la pintura")) throw new Error("no painting list");
  await tell.getByRole("button", { name: "Escuchar qué decir" }).click();
  await said(page, "Cuántas manos");
  await page.fill("#ai-text", "MOLDURAS TEST 80 pies, y el techo a 2 dólares el pie");
  await tap(/Armar estimado/);
  await see("¿Cuántos cuartos?");
  await said(page, "¿Cuántos cuartos?");
  const text = (i) => page.locator('[id^="d-"]').nth(i).inputValue();
  const box = (id, i) => page.locator(`input[id^="${id}-"]`).nth(i);
  // No price yet: the size is in the text and one price covers it.
  if ((await text(0)) !== "Pintar molduras (80 pies lineales)" || (await box("q", 0).inputValue()) !== "1") throw new Error(`trim: ${await text(0)}`);
  await see("200 pies² × $2.00 = $400.00");
  await see("Precio por pie²");
  await shot("line-price-units");
  await tap(/Guardar$/);
  await see("Falta el precio");
  await box("p", 0).fill("250");
  if ((await page.innerText("body")).includes("Falta el precio")) throw new Error("the warning stayed after the price was typed");
  // The ceiling as one price: same total.
  await tap(/Poner un solo precio/);
  if ((await text(1)) !== "Pintar techo (200 pies²)" || (await box("p", 1).inputValue()) !== "400.00") throw new Error(`ceiling: ${await text(1)}`);
  // Answering by voice builds again by itself, keeps the typed price and never asks a second question.
  const ask = page.getByTestId("ai-question");
  await ask.getByRole("button", { name: /Contestar/ }).click();
  await page.waitForTimeout(1200);
  await ask.getByRole("button", { name: /Listo, ya lo dije/ }).click();
  await ask.waitFor({ state: "detached", timeout: 15000 });
  await see("Listo. Tu estimado está abajo.");
  if ((await page.innerText("body")).includes("Falta tu precio en")) throw new Error("asked for a price that was already typed");
  if ((await page.inputValue("#ai-text")).split("\n").length !== 2) throw new Error("the answer isn't in the box");
  if (await page.getByTestId("ai-question").count()) throw new Error("asked again");
  if ((await box("p", 0).inputValue()) !== "250") throw new Error("the typed price was lost");
});

// Work with no size is never priced as if it had one, and every missing size is asked for once.
await step("big-job-missing-sizes", async () => {
  await go(`/estimates/new?customer=${customerA}`);
  await page.fill("#ai-text", "SIN MEDIDAS TEST garaje 500 pies, la casa, el deck y una cerca con puerta");
  await tap(/Armar estimado/);
  await see("Solo me falta: el tamaño de la casa por fuera, el largo de la cerca y el tamaño de las escaleras y el deck.");
  const lines = () => page.locator('[id^="d-"]').evaluateAll((els) => els.map((e) => e.value));
  const before = await lines();
  for (const l of ["Pintar la casa por fuera", "Poner cerca de aluminio", "Pintar escaleras y deck"]) if (!before.includes(l)) throw new Error(`lost: ${l}`);
  if (before.some((l) => /concreto|poste/i.test(l)) || /0 pane/.test(await page.innerText("body"))) throw new Error("priced a fence with no length");
  await shot("big-job-missing-sizes");
  const ask = page.getByTestId("ai-question");
  await ask.getByRole("button", { name: /Contestar/ }).click();
  await page.waitForTimeout(1200);
  await ask.getByRole("button", { name: /Listo, ya lo dije/ }).click();
  await ask.waitFor({ state: "detached", timeout: 15000 });
  await see("Cerca: ");
  if (!(await lines()).some((l) => /poste/i.test(l))) throw new Error("the fence wasn't priced after its length");
});

await step("manual-estimate", async () => {
  // The customer is picked by hand, not opened from their page.
  await go("/estimates/new");
  await page.fill("#title", "Cerca TEST manual");
  await page.locator('[id^="d-"]').first().fill("Pintar cerca de madera");
  await page.locator('input[id^="q-"]').first().fill("1");
  // Saved with the price missing: the customer and the line's kind must stay as picked
  // (they used to jump back to "Escoge un cliente" and "Trabajo").
  await page.selectOption("#customer_id", customerB);
  await page.locator('select[id^="k-"]').first().selectOption("material");
  await tap(/^Guardar$/);
  await see("Falta el precio");
  if ((await page.inputValue("#customer_id")) !== customerB) throw new Error("the customer was cleared after a missing price");
  if ((await page.locator('select[id^="k-"]').first().inputValue()) !== "material") throw new Error("the line's kind changed after a missing price");
  await page.locator('input[id^="p-"]').first().fill("800");
  await tap(/^Guardar$/);
  await page.waitForURL(/\/estimates\/[0-9a-f-]{36}$/);
  await see("$800");
});

// Tap Talk, let the fake microphone beep for a second, tap again.
const sayIt = async (box) => {
  await box.getByRole("button", { name: "Hablar" }).click();
  await page.waitForTimeout(1200);
  await box.getByRole("button", { name: "Listo, ya lo dije" }).click();
};

await step("address-street-only-from-iphone", async () => {
  await go("/customers/new");
  // What an iPhone does: fills in the street while another box has the focus.
  await page.locator("#phone").focus();
  const autofill = (text) => page.locator("#address").evaluate((b, v) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(b, v);
    b.dispatchEvent(new Event("input", { bubbles: true }));
    b.dispatchEvent(new Event("blur"));
  }, text);
  await autofill("12 Main Street");
  await see("Toca la dirección completa");
  await page.getByRole("option", { name: /White Plains/ }).scrollIntoViewIfNeeded();
  await shot("address-which-one");
  // Saving asks for the town and ZIP...
  const guide = page.getByTestId("missing-guide");
  await tap(/^Guardar$/);
  await guide.getByText("Te faltan 2").or(guide.getByText(/2/)).first().waitFor();
  if ((await page.locator("#address").getAttribute("data-missing")) === null) throw new Error("street-only address not asked about");
  // ...once: an owner who doesn't have them can go on (the name is still missing here).
  await page.locator("form button.btn-primary").last().click();
  await page.waitForFunction(() => !document.querySelector("#address").hasAttribute("data-missing"), null, { timeout: 5000 });
  await page.locator("#name").and(page.locator("[data-missing]")).waitFor();
  // Tapping the full one is all it takes.
  await page.fill("#name", "Solo Calle TEST");
  await page.getByRole("option", { name: "12 Main Street, White Plains, NY 10601" }).click();
  if ((await page.inputValue("#address")) !== "12 Main Street, White Plains, NY 10601") throw new Error("full address not filled in");
  await page.waitForFunction(() => !document.querySelector("[data-missing]"), null, { timeout: 5000 });
  if (await page.getByText("Toca la dirección completa").count()) throw new Error("the list stayed after choosing");
});

await step("add-customer-by-voice", async () => {
  await go("/customers/new");
  await page.evaluate(() => { window.__voiceMs = 30; });
  const box = page.getByTestId("voice-customer");
  await sayIt(box);
  await said(page, "Nombre: Marta Voz TEST");
  await said(page, "9 1 4, 5 5 5, 0 1 6 6");
  await said(page, "toca Guardar");
  if ((await page.inputValue("#name")) !== "Marta Voz TEST" || (await page.inputValue("#phone")) !== "(914) 555-0166") throw new Error("form not filled in");
  if (!(await page.locator('input[name="language"][value="es"]').isChecked()) || !(await page.locator('input[name="source"][value="facebook"]').isChecked())) throw new Error("language or source not chosen");
  // Half an address: the full ones it could be are offered.
  await page.getByRole("option", { name: "12 Main Street, White Plains, NY 10601" }).click();
  await shot("voice-customer-filled");
  // Fix only the phone, by voice.
  await sayIt(box);
  await said(page, "0 1 7 7");
  if ((await page.inputValue("#phone")) !== "(914) 555-0177" || (await page.inputValue("#name")) !== "Marta Voz TEST" || !(await page.inputValue("#address")).includes("10601")) throw new Error("the fix changed something else");
  await tap(/^Guardar$/);
  await page.waitForURL(/\/customers\/[0-9a-f-]{36}$/);
  await see("Marta Voz TEST");
  await admin(`customers?id=eq.${page.url().split("/").pop()}`, { method: "DELETE", rest: true });
});

await step("change-estimate-by-voice", async () => {
  await go(`/estimates/new?customer=${customerB}`);
  if (await page.getByTestId("voice-change").count()) throw new Error("nothing to change yet");
  await page.fill("#title", "Cerca VOZ TEST");
  await page.locator('[id^="d-"]').first().fill("Pintar cerca");
  await page.locator('input[id^="p-"]').first().fill("800");
  await unfold("estimate-extras");
  await page.fill("#tax_percent", "0");
  await tap(/^Guardar$/);
  await page.waitForURL(/\/estimates\/[0-9a-f-]{36}$/);
  const id = page.url().split("/").pop();
  await go(`/estimates/${id}/edit`);
  await page.evaluate(() => { window.__voiceMs = 30; });
  const box = page.getByTestId("voice-change");
  await sayIt(box);
  await said(page, "precio 900 dólares");
  await said(page, "Agregué Pintar la puerta TEST");
  await said(page, "Descuento: 10 por ciento");
  await said(page, "El nuevo total es 900 dólares"); // (900 + 2 x 50) less 10%
  await shot("voice-change-applied");
  await box.getByRole("button", { name: /Deshacer/ }).click();
  await said(page, "Quedó como estaba antes");
  if ((await page.locator('input[id^="p-"]').first().inputValue()) !== "800.00" || (await page.inputValue("#discount_value")) !== "" || (await page.locator('[id^="d-"]').count()) !== 1) throw new Error("undo didn't bring it back");
  await sayIt(box);
  await page.waitForFunction(() => document.querySelectorAll('[id^="d-"]').length === 2);
  // Nothing is saved until the owner taps Save.
  const [untouched] = await admin(`estimates?select=total_cents&id=eq.${id}`, { rest: true });
  if (untouched.total_cents !== 80000) throw new Error("saved without tapping Guardar");
  await tap(/^Guardar$/);
  await page.waitForURL(/\/estimates\/[0-9a-f-]{36}$/);
  const [after] = await admin(`estimates?select=total_cents&id=eq.${id}`, { rest: true });
  if (after.total_cents !== 90000) throw new Error(`total ${after.total_cents}`);
  await admin(`estimates?id=eq.${id}`, { method: "DELETE", rest: true });
});

/** The box is the one highlighted, and it can really be seen: not behind the top bar, the tabs or the card. */

// A box that needs fixing inside the folded part opens it.
await step("save-opens-the-folded-part", async () => {
  await go("/estimates/new");
  await page.selectOption("#customer_id", customerA);
  await page.locator('[id^="d-"]').first().fill("Pintar TEST");
  await page.locator('input[id^="p-"]').first().fill("100");
  await unfold("estimate-extras");
  await page.fill("#discount_value", "150");
  await page.getByTestId("estimate-extras").locator("summary").click();
  if (await page.locator("#discount_value").isVisible()) throw new Error("didn't fold away");
  await page.getByTestId("estimate-extras").getByText("Descuento 150%").waitFor();
  await tap(/^Guardar$/);
  await takenTo("discount_value");
  await shot("missing-in-folded-part", true);
  await forgetDrafts();
});

// Michael, Dec 22: a long estimate said only "This is required" and he had to look for what.
await step("save-goes-to-what-is-missing", async () => {
  await go("/estimates/new");
  await page.evaluate(() => { window.__voiceMs = 30; });
  const guide = page.getByTestId("missing-guide");
  const d = page.locator('[id^="d-"]');
  const p = page.locator('input[id^="p-"]');
  for (let n = 0; n < 9; n++) {
    if (n) await tap(/Agregar otra línea/);
    await d.nth(n).fill(`Trabajo ${n + 1} TEST`);
    if (![2, 6].includes(n)) await p.nth(n).fill("100");
  }
  const third = await p.nth(2).getAttribute("id");
  const seventh = await p.nth(6).getAttribute("id");
  await unfold("estimate-extras");
  await page.fill("#notes", "x");
  await page.locator('button:text-is("Guardar")').last().click();
  // In English too.
  await page.getByRole("button", { name: "EN", exact: true }).first().click();
  await see("Add another line");
  await page.locator('button:text-is("Save")').last().click();
  await guide.getByText("Choose the customer").waitFor();
  await takenTo("customer_id");
  await shot("missing-customer-english", true);
  await page.getByRole("button", { name: "ES", exact: true }).first().click();
  await see("Agregar otra línea");
  await page.locator('button:text-is("Guardar")').last().click();
  // Three things: the customer first, then on to each price by itself.
  await guide.getByText("Quedan 3 cosas").waitFor();
  await guide.getByText("Falta escoger el cliente").waitFor();
  await said(page, "Falta escoger el cliente");
  await takenTo("customer_id");
  await shot("missing-customer", true);
  await page.selectOption("#customer_id", customerB);
  await guide.getByText("Falta el precio de «Trabajo 3 TEST»").waitFor();
  await takenTo(third);
  await shot("missing-price", true);
  // Said out loud: goes on that line only, is said back, and the next one comes.
  await sayIt(guide);
  await said(page, "Trabajo 3 TEST: precio 450 dólares");
  await said(page, "Falta el precio de «Trabajo 7 TEST»");
  if ((await p.nth(2).inputValue()) !== "450.00" || (await p.nth(6).inputValue()) !== "") throw new Error("the price went to the wrong line");
  await takenTo(seventh);
  // Typed: leaving the box is enough, and Save is right there.
  await p.nth(6).fill("80");
  await p.nth(6).blur();
  await guide.getByText("Ya está todo").waitFor();
  await shot("missing-all-set", true);
  if (await page.locator("[data-missing]").count()) throw new Error("something is still highlighted");
  await guide.getByRole("button", { name: "Guardar" }).click();
  await page.waitForURL(/\/estimates\/[0-9a-f-]{36}$/);
  await admin(`estimates?id=eq.${page.url().split("/").pop()}`, { method: "DELETE", rest: true });
});

// Michael, Dec 28: he said a missing price on his iPhone and it kept answering that it heard nothing.
await step("missing-price-said-out-loud-is-heard", async () => {
  await go(`/estimates/new?customer=${customerA}`);
  await page.evaluate(() => { window.__voiceMs = 30; });
  const guide = page.getByTestId("missing-guide");
  const price = page.locator('input[id^="p-"]').first();
  await page.locator('[id^="d-"]').first().fill("Trabajo 3 TEST");
  await page.locator('button:text-is("Guardar")').last().click();
  await guide.getByText("Falta el precio de «Trabajo 3 TEST»").waitFor();
  // The microphone gives no sound the first `dead` times it's opened, as an iPhone's can after talking.
  await page.evaluate(() => {
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    window.__opened = 0;
    window.__dead = 1;
    navigator.mediaDevices.getUserMedia = async (c) => {
      window.__opened += 1;
      return window.__opened > window.__dead ? real(c) : new AudioContext().createMediaStreamDestination().stream;
    };
  });
  await guide.getByRole("button", { name: "Hablar" }).click();
  await page.waitForFunction(() => window.__opened === 2, null, { timeout: 5000 }).catch(() => { throw new Error("a deaf microphone wasn't opened again"); });
  await page.waitForTimeout(1200);
  // And the answer is so short that it's missed the first time.
  await fetch("http://127.0.0.1:4010/miss/once", { method: "POST" });
  await guide.getByRole("button", { name: "Listo, ya lo dije" }).click();
  await said(page, "Trabajo 3 TEST: precio 450 dólares");
  if ((await price.inputValue()) !== "450.00") throw new Error("the price isn't in the box");
  // A microphone that never comes back is called that, not "I didn't hear anything".
  await price.fill("");
  await page.locator('button:text-is("Guardar")').last().click();
  await guide.getByText("Falta el precio de «Trabajo 3 TEST»").waitFor();
  await page.evaluate(() => { window.__opened = 0; window.__dead = 99; });
  await fetch("http://127.0.0.1:4010/miss/all", { method: "POST" });
  await guide.getByRole("button", { name: "Hablar" }).click();
  await page.waitForFunction(() => window.__opened === 3, null, { timeout: 8000 });
  await page.waitForTimeout(1000);
  await guide.getByRole("button", { name: "Listo, ya lo dije" }).click();
  await guide.getByText("El micrófono del teléfono no se prendió").waitFor();
  await shot("missing-price-dead-mic", true);
  // It did turn on, but there really was nothing to hear.
  await page.evaluate(() => { window.__opened = 0; window.__dead = 0; });
  await sayIt(guide);
  await guide.getByText("No escuché nada").waitFor();
  await fetch("http://127.0.0.1:4010/miss/none", { method: "POST" });
  await forgetDrafts();
});

await step("other-forms-name-what-is-missing", async () => {
  const guide = page.getByTestId("missing-guide");
  const save = () => page.locator('button:text-is("Guardar")').last().click();
  await go("/customers/new");
  await page.fill("#email", "no-es-correo");
  await save();
  await guide.getByText("Falta esto: Nombre").waitFor();
  await takenTo("name");
  await shot("missing-customer-name", true);
  await page.fill("#name", "Borrar TEST");
  await page.locator("#name").blur();
  await guide.getByText(/Revisa esto: /).waitFor();
  await takenTo("email");
  await page.fill("#email", "ok@cuadrix-test.local");
  await page.locator("#email").blur();
  await guide.getByText("Ya está todo").waitFor();
  // A job, with its name said out loud.
  await go("/schedule/new");
  await page.evaluate(() => { window.__voiceMs = 30; });
  await page.fill("#day", "");
  await save();
  await guide.getByText("Quedan 2 cosas").waitFor();
  await takenTo("title");
  await sayIt(guide);
  await takenTo("day");
  if (!(await page.inputValue("#title"))) throw new Error("the words aren't in the box");
  await shot("missing-job-day", true);
  // An agreement with a blank left in it.
  await go(`/documents/new?kind=agreement&customer=${customerB}`);
  await page.fill("#body", "Total: [total]");
  await page.locator("form button.btn-primary").last().click();
  await guide.getByText(/corchetes/).waitFor();
  await takenTo("body");
});

// Too few details for the voice draft, then the owner types the lines: the customer must still get
// a title that names the work and a note that doesn't promise an estimate later.
await step("vague-draft-still-reads-right", async () => {
  await go(`/estimates/new?customer=${customerA}`);
  await page.fill("#ai-text", "un estimado VAGO TEST");
  await tap(/Armar estimado/);
  await see("¿Qué trabajo es?");
  await tap(/Saltar/);
  if (await page.getByTestId("ai-question").count()) throw new Error("Skip left the question");
  if (await page.inputValue("#title")) throw new Error("placeholder title kept");
  await page.locator('[id^="d-"]').first().fill("Pintura interior (por pie²)");
  await page.locator('[id^="c-"]').first().fill("Interior painting (per sq ft)");
  await page.locator('input[id^="q-"]').first().fill("10");
  await page.locator('input[id^="p-"]').first().fill("25");
  await tap(/^Guardar$/);
  await page.waitForURL(/\/estimates\/[0-9a-f-]{36}$/);
  const id = page.url().split("/").pop();
  await see("Pintura interior");
  const [saved] = await admin(`estimates?select=title,message,public_token&id=eq.${id}`, { rest: true });
  if (!/Pintura interior$/.test(saved.title)) throw new Error(`title: ${saved.title}`);
  if (!/Gracias por la oportunidad/.test(saved.message)) throw new Error(`note: ${saved.message}`);
  await go(`/e/${saved.public_token}`);
  await see("Pintura interior");
  await shot("vague-draft-customer-page");
  if (/detailed estimate|New estimate/i.test(await page.innerText("body"))) throw new Error("customer still sees the placeholder");
  await admin(`estimates?id=eq.${id}`, { method: "DELETE", rest: true });
});

// WhatsApp, text and email are all in plain sight; text and email open the owner's own app, filled in.
await step("estimate-three-ways-to-send", async () => {
  await go(`/estimates/${estimateId}`);
  const share = page.getByTestId("share");
  await share.getByText("Mandar por WhatsApp").first().waitFor();
  const sms = decodeURIComponent(await share.getByRole("link", { name: "Mandar por mensaje" }).getAttribute("href"));
  const mail = decodeURIComponent(await share.getByRole("link", { name: "Mandar por correo" }).getAttribute("href"));
  if (!/^sms:\+?\d{10,}\?&body=.*\/e\//s.test(sms)) throw new Error(`text link wrong: ${sms}`);
  if (!/^mailto:.*subject=.*body=.*\/e\//s.test(mail)) throw new Error(`email link wrong: ${mail}`);
  if (await share.getByText("Copiar mensaje con enlace").isVisible()) throw new Error("the rest should be folded away");
  await share.scrollIntoViewIfNeeded();
  await shot("estimate-three-ways-to-send");
});

await step("estimate-send-copy-link", async () => {
  await go(`/estimates/${estimateId}`);
  await unfold("share-more");
  await tap(/Copiar mensaje con enlace/);
  await page.waitForTimeout(800);
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  // The greeting comes with the link, and the link is short.
  estimateToken = copied.match(/^(?:Hi|Hola) .+: https?:\/\/\S+\/e\/([0-9a-z]{16})$/)?.[1];
  if (!estimateToken) throw new Error(`copied message looks wrong: ${copied}`);
  await see("Copiado");
  await shot("estimate-copied-message");
  // What WhatsApp and texts show for the link: the business, not Cuadrix's own tagline.
  const html = await (await page.request.get(`${BASE}/e/${estimateToken}`)).text();
  const og = (p) => html.match(new RegExp(`<meta property="og:${p}" content="([^"]*)"`))?.[1] ?? "";
  if (!/#\d+ · ./.test(og("title")) || !og("site_name") || !og("description") || !/^https?:/.test(og("image"))) throw new Error(`link preview wrong: ${og("title")} | ${og("site_name")} | ${og("description")} | ${og("image")}`);
});

await step("long-links-already-sent-still-open", async () => {
  const [{ public_token: short }] = await admin(`estimates?id=eq.${estimateId}&select=public_token`, { rest: true });
  const long = "ab12".repeat(16);
  await admin(`estimates?id=eq.${estimateId}`, { method: "PATCH", rest: true, body: { public_token: long } });
  await go(`/e/${long}`);
  await see("Estimate");
  await admin(`estimates?id=eq.${estimateId}`, { method: "PATCH", rest: true, body: { public_token: short } });
});

await step("estimate-photo-add", async () => {
  await go(`/estimates/${estimateId}`);
  await see("Fotos y medidas");
  // A made-up 3000×2000 phone photo; the app shrinks it before it uploads.
  const dataUrl = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 3000; c.height = 2000;
    const x = c.getContext("2d");
    x.fillStyle = "#b45309"; x.fillRect(0, 0, 3000, 2000);
    x.fillStyle = "#fff"; x.font = "bold 300px sans-serif"; x.fillText("PARED", 600, 1100);
    return c.toDataURL("image/jpeg", 0.9);
  });
  await page.getByTestId("photo-input").setInputFiles({
    name: "IMG_0001.jpg", mimeType: "image/jpeg", buffer: Buffer.from(dataUrl.split(",")[1], "base64"),
  });
  await page.locator('[data-testid="estimate-photo"] img[src*="/storage/v1/object/sign/estimate-photos/"]').first().waitFor({ timeout: 15000 });
});

await step("estimate-photo-note", async () => {
  await page.getByPlaceholder(/Nota o medida/).first().fill("Pared del fondo 12 ft 4 in");
  await tap(/Guardar nota/);
  await page.waitForTimeout(1500);
  await page.reload({ waitUntil: "networkidle" });
  if ((await page.getByPlaceholder(/Nota o medida/).first().inputValue()) !== "Pared del fondo 12 ft 4 in") throw new Error("photo note not saved");
});

await step("customer-listens-to-estimate", async () => {
  const customer = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1 });
  const p = await customer.newPage();
  await fakeVoice(p);
  await p.addInitScript(() => { window.__voiceMs = 30; });
  await p.goto(`${BASE}/e/${estimateToken}`, { waitUntil: "networkidle" });
  await p.getByTestId("listen").click();
  // In the natural voice, which an iPhone plays in silent mode too (its own voice it doesn't).
  await said(p, /ID3 mock speech aura-2-.*-en: .*This is an estimate from/);
  await said(p, /ID3 .*The total is/);
  await said(p, /ID3 .*Accept and sign/);
  if (await p.getByTestId("listen-no-sound").count()) throw new Error("says there's no sound");
  // Stop cuts it, and it doesn't go on with the next sentence.
  await p.evaluate(() => { window.__voiceMs = 5000; });
  await p.waitForFunction(() => document.querySelector('[data-testid="listen"]').getAttribute("aria-pressed") === "false");
  const before = await p.evaluate(() => window.__said.length);
  await p.getByTestId("listen").click();
  await p.waitForFunction((n) => window.__said.length > n, before);
  const count = await p.evaluate(() => window.__said.length);
  await p.screenshot({ path: path.join(OUT, `${String(++shotNo).padStart(2, "0")}-customer-listening.png`), fullPage: true });
  await p.getByTestId("listen").click();
  await p.waitForTimeout(400);
  if ((await p.evaluate(() => window.__said.length)) !== count) throw new Error("kept talking after Stop");
  if ((await p.getByTestId("listen").getAttribute("aria-pressed")) !== "false") throw new Error("still shows Stop");

  // Opened again: the recordings are reused, never paid for twice.
  const paid = async () => (await admin("usage_events?select=id&kind=eq.tts", { rest: true })).length;
  const once = await paid();
  await p.reload({ waitUntil: "networkidle" });
  await p.evaluate(() => { window.__voiceMs = 30; });
  const [asked] = await Promise.all([
    p.waitForRequest((r) => r.url().endsWith("/api/listen")),
    p.getByTestId("listen").click(),
  ]);
  await said(p, /ID3 .*Accept and sign/);
  if ((await paid()) !== once) throw new Error("paid twice for the same recording");
  // Nobody can make it say something our page didn't write.
  const other = await p.request.post(`${BASE}/api/listen`, { data: { ...asked.postDataJSON(), text: "Something else" } });
  if (other.status() !== 403) throw new Error(`read out text that isn't ours: ${other.status()}`);

  // If the natural voice can't be made, the phone's own reads it and the screen says what to do.
  await p.route("**/api/listen", (r) => r.fulfill({ status: 503 }));
  await p.reload({ waitUntil: "networkidle" });
  await p.evaluate(() => { window.__voiceMs = 30; });
  await p.getByTestId("listen").click();
  await said(p, /^(?!ID3).*Accept and sign/);
  await see("Turn off silent mode", p);
  await p.screenshot({ path: path.join(OUT, `${String(++shotNo).padStart(2, "0")}-customer-no-sound.png`), fullPage: true });
  await customer.close();
});

await step("estimate-photo-on-customer-link", async () => {
  const customer = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1 });
  const p = await customer.newPage();
  await p.goto(`${BASE}/e/${estimateToken}`, { waitUntil: "networkidle" });
  await p.getByTestId("customer-photos").waitFor({ timeout: 10000 });
  await see("Pared del fondo 12 ft 4 in", p);
  await p.screenshot({ path: path.join(OUT, `${String(++shotNo).padStart(2, "0")}-customer-photos.png`), fullPage: true });
  await customer.close();
});


// ---------- Translated WhatsApp inbox (run-local.sh stands in for Twilio) ----------
const MOCK_TWILIO = process.env.MOCK_TWILIO || "";
if (MOCK_TWILIO) {
  const twilioSent = async () => (await fetch(`${MOCK_TWILIO}/sent`)).json();
  /** A customer's WhatsApp reply, signed the way Twilio signs it. */
  async function customerWrites(from, body, sid, extra = {}) {
    const url = `${BASE}/api/twilio/whatsapp`;
    const params = { From: `whatsapp:${from}`, To: "whatsapp:+19146476987", Body: body, MessageSid: sid, NumMedia: "0", ...extra };
    const data = Object.keys(params).sort().reduce((acc, k) => acc + k + params[k], url);
    const signature = createHmac("sha1", process.env.TWILIO_AUTH_TOKEN || "test-token").update(data).digest("base64");
    return fetch(url, { method: "POST", headers: { "x-twilio-signature": signature, "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params) });
  }
  await step("whatsapp-send-estimate-translated", async () => {
    await go(`/estimates/${estimateId}`);
    await tap(/Mandar por WhatsApp, traducido/);
    await page.waitForURL(new RegExp(`/messages/${customerA}$`));
    await see("Le mandaste el estimado");
    await see("Le llegó así");
    const last = (await twilioSent()).at(-1);
    if (last?.To !== "whatsapp:+19145550111" || !last.ContentSid) throw new Error(`expected a template to Jane, got ${JSON.stringify(last)}`);
    if (!JSON.parse(last.ContentVariables)["3"].includes(`/e/${estimateToken}`)) throw new Error("estimate link missing from the template");
  });
  await step("whatsapp-forged-reply-refused", async () => {
    const res = await fetch(`${BASE}/api/twilio/whatsapp`, { method: "POST", body: new URLSearchParams({ From: "whatsapp:+19145550111", Body: "fake", MessageSid: "SMfake" }) });
    if (res.status !== 403) throw new Error(`a reply without Twilio's signature got ${res.status}`);
  });
  await step("whatsapp-customer-reply-arrives-translated", async () => {
    const res = await customerWrites("+19145550111", "Looks great! Can you start Monday?", `SMtest${run}`);
    if (!res.ok) throw new Error(`webhook answered ${res.status}`);
    // Twilio may send the same message twice: it must show once.
    await customerWrites("+19145550111", "Looks great! Can you start Monday?", `SMtest${run}`);
    await go("/home");
    await see("mensajes nuevos");
    await go("/messages");
    await see("Jane Testcustomer");
    await link(/Jane Testcustomer/);
    await see("[ES] Looks great! Can you start Monday?");
    await see("Lo que escribió");
    const n = (await page.innerText("main")).split("[ES] Looks great!").length - 1;
    if (n !== 1) throw new Error(`the reply shows ${n} times`);
  });
  /** A voice note or photo, as Twilio announces it: a link to the file on Twilio. */
  const mediaFrom = (name, type) => ({ NumMedia: "1", MediaContentType0: type, MediaUrl0: `${MOCK_TWILIO}/2010-04-01/Accounts/ACtest/Messages/MM${run}/Media/${name}${run}` });
  await step("whatsapp-voice-note-plays-with-words-and-translation", async () => {
    const res = await customerWrites("+19145550111", "", `SMvoice${run}`, mediaFrom("voice", "audio/ogg"));
    if (!res.ok) throw new Error(`webhook answered ${res.status}`);
    await go(`/messages/${customerA}`);
    await see("[ES] Hi, can you come Tuesday to look at the kitchen?", page, 20000);
    await see("Lo que dijo");
    await see("Nota de voz");
    const main = (await page.innerText("main")).toLowerCase();
    if (main.includes("foto")) throw new Error("a voice note is called a photo");
    const src = await page.getByTestId("chat-voice").last().getAttribute("src");
    const audio = await page.request.get(`${BASE}${src}`);
    if (!audio.ok() || !(await audio.body()).toString().includes("OggS mock voice")) throw new Error(`the voice note doesn't play (${audio.status()})`);
    // Twilio's copy is deleted once ours is saved.
    const deleted = await (await fetch(`${MOCK_TWILIO}/deleted`)).json();
    if (!deleted.some((u) => u.includes(`voice${run}`))) throw new Error("Twilio's copy of the voice note wasn't deleted");
    // The translation, read out loud.
    await page.getByTestId("chat-hear").last().waitFor();
    const spoken = await page.request.get(`${BASE}${src}?part=speech`);
    if (!spoken.ok() || spoken.headers()["content-type"] !== "audio/mpeg") throw new Error(`hear it answered ${spoken.status()} ${spoken.headers()["content-type"]}`);
    // Other businesses can't open it.
    const stranger = await browser.newContext();
    const refused = await stranger.request.get(`${BASE}${src}`, { maxRedirects: 0 });
    await stranger.close();
    const where = refused.headers().location ?? "";
    if (refused.ok() || where.includes("/storage/v1/")) throw new Error(`someone signed out opened the voice note (${refused.status()} ${where})`);
  });
  await step("whatsapp-voice-note-without-clear-words", async () => {
    await customerWrites("+19145550111", "", `SMsilence${run}`, mediaFrom("silence", "audio/ogg"));
    await go(`/messages/${customerA}`);
    await see("No se entendieron las palabras", page, 20000);
    if ((await page.getByTestId("chat-voice").count()) < 2) throw new Error("the player is missing when no words were heard");
  });
  await step("whatsapp-photo-shows-in-chat", async () => {
    await customerWrites("+19145550111", "", `SMphoto${run}`, mediaFrom("photo", "image/png"));
    await go(`/messages/${customerA}`);
    const img = page.getByTestId("chat-photo").last();
    await img.waitFor({ timeout: 20000 });
    await page.waitForFunction((el) => el.complete && el.naturalWidth > 0, await img.elementHandle(), { timeout: 10000 });
  });
  await step("whatsapp-owner-answers-translated", async () => {
    await go(`/messages/${customerA}`);
    await page.fill('textarea[name="text"]', "Sí, el lunes a las 8 de la mañana");
    await tap(/^Enviar$/);
    await see("[EN] Sí, el lunes a las 8 de la mañana");
    const [text, voice] = (await twilioSent()).slice(-2);
    // The customer wrote in the last 24 hours, so it goes as free text with the business name on top...
    if (!text?.Body?.startsWith("*") || !text.Body.includes("[EN] Sí, el lunes")) throw new Error(`expected translated free text, got ${JSON.stringify(text)}`);
    // ...then the same words as a voice note in the customer's language ("Also send as a voice note" starts on).
    if (voice?.To !== "whatsapp:+19145550111" || !voice.MediaUrl || voice.Body) throw new Error(`expected a voice note, got ${JSON.stringify(voice)}`);
    const file = await fetch(voice.MediaUrl);
    if (!file.ok || !(await file.text()).includes("mock speech")) throw new Error(`Twilio can't fetch the voice note (${file.status})`);
    await see("Lo que escucha");
    const src = await page.getByTestId("chat-sent-voice").last().getAttribute("src");
    if (!(await page.request.get(`${BASE}${src}`)).ok()) throw new Error("the owner can't play the voice note they sent");
  });
  await step("whatsapp-owner-turns-voice-notes-off", async () => {
    await go(`/messages/${customerA}`);
    await page.getByTestId("chat-also-voice").uncheck();
    const before = (await twilioSent()).length;
    await page.fill('textarea[name="text"]', "Perfecto, nos vemos");
    await tap(/^Enviar$/);
    await see("[EN] Perfecto, nos vemos");
    const after = await twilioSent();
    if (after.length !== before + 1 || after.at(-1).MediaUrl) throw new Error(`expected only the text, got ${JSON.stringify(after.slice(before))}`);
    // The choice is remembered on this phone.
    await go(`/messages/${customerA}`);
    if (await page.getByTestId("chat-also-voice").isChecked()) throw new Error("voice notes turned back on by themselves");
    await page.getByTestId("chat-also-voice").check();
  });
  await step("whatsapp-summary-to-customer-notes", async () => {
    await go(`/messages/${customerA}`);
    await tap(/Guardar resumen en notas/);
    await see("el resumen quedó en las notas");
    await go(`/customers/${customerA}`);
    await see("Resumen TEST: el cliente quiere empezar el lunes");
  });
  await step("whatsapp-new-message-picks-customer", async () => {
    await go("/messages");
    await link(/New message|Mensaje nuevo/);
    await page.waitForURL(/\/messages\/new/);
    await page.fill('input[name="q"]', "José");
    await page.press('input[name="q"]', "Enter");
    await page.waitForURL(/q=/);
    await link(/José Prueba/);
    await page.waitForURL(new RegExp(`/messages/${customerB}$`));
  });
  await step("whatsapp-new-message-asks-for-phone", async () => {
    const [m] = await admin(`business_members?select=business_id&user_id=eq.${ownerId}`, { rest: true });
    const [c] = await admin("customers", { method: "POST", rest: true, body: { business_id: m.business_id, name: "Nophone Testcustomer", language: "en" } });
    await go("/messages/new?q=Nophone");
    await link(/Nophone Testcustomer/);
    await page.waitForURL(/customer=/);
    await page.fill("#phone", "123");
    await tap(/Guardar y abrir el chat|Save and open the chat/);
    await page.waitForURL(/error=phone/);
    await page.fill("#phone", "(914) 555-0177");
    await tap(/Guardar y abrir el chat|Save and open the chat/);
    await page.waitForURL(new RegExp(`/messages/${c.id}$`));
  });
  await step("whatsapp-from-customer-page", async () => {
    await go(`/customers/${customerB}`);
    await link(/^WhatsApp$/);
    await page.waitForURL(new RegExp(`/messages/${customerB}$`));
    await see("Cuadrix se lo manda a José en español");
  });
  await step("spanish-customer-shows-in-english-when-the-app-is", async () => {
    // A conversation has to exist before José can answer.
    await page.fill('textarea[name="text"]', "¿Le queda bien el lunes?");
    await tap(/^Enviar$/);
    await page.locator("main li", { hasText: "¿Le queda bien el lunes?" }).waitFor();
    await customerWrites("+19145550122", "¿Pueden venir el martes?", `SMjose${run}`);
    await see("¿Pueden venir el martes?");
    const spent = async () => (await admin(`usage_events?select=id&kind=eq.ai_translate`, { rest: true })).length;
    const chat = page.url();
    await go("/home");
    await page.getByRole("button", { name: "EN" }).first().click();
    await see("Customers");
    // The list fills in by itself, then the chat has it already.
    await go("/messages");
    await see("[EN] ¿Pueden venir el martes?", page, 20000);
    await page.goto(chat, { waitUntil: "networkidle" });
    const bubble = page.locator("li", { has: page.getByTestId("chat-hear") }).last();
    const text = await bubble.innerText();
    if (!/^\[EN\] ¿Pueden venir[\s\S]*Hear it in English[\s\S]*what they wrote[\s\S]*¿Pueden venir/i.test(text.trim())) throw new Error(`not in English first: ${text}`);
    const [request] = await Promise.all([page.waitForRequest(/part=speech/), bubble.getByTestId("chat-hear").click()]);
    const said = (await (await page.request.get(request.url())).body()).toString();
    if (!/-en: \[EN\]/.test(said)) throw new Error(`"Hear it in English" read: ${said}`);
    // Kept, so refreshing doesn't pay for it again.
    const before = await spent();
    await page.waitForTimeout(9000);
    if ((await spent()) !== before) throw new Error("it was translated again");
    await shot("spanish-customer-in-english");
    await go("/home");
    await page.getByRole("button", { name: "ES" }).first().click();
    await see("Clientes");
    await page.goto(chat, { waitUntil: "networkidle" });
    await see("Escuchar en español");
    if (!(await bubble.innerText()).trim().startsWith("¿Pueden venir")) throw new Error("Spanish isn't first with the app in Spanish");
  });

  // ---------- Texting (SMS, 0053): opt-in on the customer's page, replies in Mensajes ----------
  // ---------- Translated phone calls on one phone (Twilio's side is played here) ----------
  const voice = async (url, params) => {
    const data = Object.keys(params).sort().reduce((acc, k) => acc + k + params[k], url);
    const signature = createHmac("sha1", process.env.TWILIO_AUTH_TOKEN || "test-token").update(data).digest("base64");
    const res = await fetch(url, { method: "POST", headers: { "x-twilio-signature": signature, "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params) });
    if (!res.ok) throw new Error(`${url} answered ${res.status}`);
    return (await res.text()).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
  };
  const attr = (xml, name) => (xml.match(new RegExp(`${name}="([^"]*)"`)) ?? [])[1];
  /** A customer calls in: the choice of language first (`key`), then Twilio goes on by itself. */
  const callsIn = async (from, CallSid, key) => {
    const form = { From: from, To: "+19146476987", CallSid, CallStatus: "ringing" };
    const choice = await voice(`${BASE}/api/twilio/voice/incoming`, form);
    if (!/For English, press 1\.|Para español, marca 2\./.test(choice)) throw new Error(`no choice of language: ${choice}`);
    return key ? voice(attr(choice, "action"), { ...form, Digits: key }) : voice(choice.match(/<Redirect[^>]*>([^<]+)</)[1], form);
  };
  const callsMade = async (kind) => (await twilioSent()).filter((m) => m.call === kind);
  const until = async (what, fn, ms = 10000) => {
    const end = Date.now() + ms;
    for (;;) {
      const v = await fn();
      if (v) return v;
      if (Date.now() > end) throw new Error(`waited too long for ${what}`);
      await new Promise((r) => setTimeout(r, 100));
    }
  };
  /** One side's live connection, as Twilio opens it from the call's instructions. */
  const relaySide = async (xml, sid, token) => {
    const heard = [];
    const ws = new WebSocket(attr(xml, "url"));
    let closed = false;
    ws.onclose = () => { closed = true; };
    ws.onmessage = (m) => {
      heard.push(JSON.parse(m.data).token);
      for (const value of ["on", "off"]) ws.send(JSON.stringify({ type: "info", name: "agentSpeaking", value }));
    };
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error("live connection refused")); });
    const param = (n) => (xml.match(new RegExp(`<Parameter name="${n}" value="([^"]*)"`)) ?? [])[1];
    ws.send(JSON.stringify({ type: "setup", callSid: sid, customParameters: { call: param("call"), side: param("side"), token: token ?? param("token") } }));
    return { heard, ws, isClosed: () => closed, talk: (voicePrompt) => {
      ws.send(JSON.stringify({ type: "info", name: "clientSpeaking", value: "off" }));
      ws.send(JSON.stringify({ type: "prompt", voicePrompt, lang: "x", last: true }));
    }, hears: (text) => until(`"${text}"`, () => heard.some((h) => h.includes(text))) };
  };

  await step("call-one-phone", async () => {
    await go(`/customers/${customerA}`);
    await page.getByTestId("translated-call").click();
    await see("Con un solo teléfono");
    await page.getByRole("button", { name: "Llamar con traductor" }).click();
    await see("Tu teléfono está sonando");
    await shot("call-one-phone-ringing");
    // 1. The owner's own phone rings, from the Cuadrix number, and asks for a key press.
    const own = (await callsMade("start")).at(-1);
    if (own.From !== "+19146476987" || own.To === "+19145550111") throw new Error(`rang ${own.To} first`);
    const ask = await voice(own.Url, { CallSid: own.sid, CallStatus: "in-progress" });
    if (!/<Gather/.test(ask) || !ask.includes("marca uno")) throw new Error(ask);
    // Tapping again while a call is going doesn't start a second one.
    await page.getByRole("button", { name: "Llamar con traductor" }).click();
    await see("Ya tienes una llamada");
    // 2. The key press rings the customer.
    const ownerXml = await voice(attr(ask, "action"), { CallSid: own.sid, Digits: "1", CallStatus: "in-progress" });
    const theirs = (await callsMade("start")).at(-1);
    if (theirs.To !== "+19145550111") throw new Error(`rang ${theirs.To}, not the customer`);
    const owner = await relaySide(ownerXml, own.sid);
    owner.talk("bueno bueno"); // still ringing: must not reach the customer
    // It rings for a moment, as in real life: picking up within milliseconds of the words is a race, not a bug.
    await page.waitForTimeout(1500);
    // 3. The customer hears the notice first, in their language.
    const customerXml = await voice(theirs.Url, { CallSid: theirs.sid, CallStatus: "in-progress" });
    if (!/calling through Quadreeks.*not recorded.*hang up/.test(attr(customerXml, "welcomeGreeting") ?? "") || attr(customerXml, "language") !== "en-US") throw new Error(customerXml);
    const customer = await relaySide(customerXml, theirs.sid);
    await owner.hears("contestó");
    // 4. Each one hears the other, translated, in order.
    owner.talk("Podemos empezar el lunes a las ocho. El total es $1,200.50 con materiales.");
    await customer.hears("[EN] Podemos empezar el lunes a las ocho.");
    await customer.hears("El total es $1,200.50 con materiales.");
    customer.talk("Monday works for me");
    await owner.hears("[ES] Monday works for me");
    // A TV in the room isn't passed on, by the translator or by its backup.
    customer.talk("And now the weather, TV-TEST");
    customer.talk("See you then");
    await owner.hears("[ES] See you then");
    if (owner.heard.some((h) => h.includes("TV-TEST"))) throw new Error("the TV was translated");
    // Twilio refuses the faster listening: the call connects again without it, once.
    if (attr(customerXml, "speechModel") !== "flux" || attr(ownerXml, "turnDetection") !== "true") throw new Error("slow listening");
    const again = await voice(attr(customerXml, "action"), { CallSid: theirs.sid, CallStatus: "in-progress", SessionStatus: "failed", ErrorCode: "64101" });
    if (attr(again, "speechModel") || !attr(again, "action")?.includes("plain=1") || !/not recorded/.test(attr(again, "welcomeGreeting") ?? "")) throw new Error(again);
    if (customer.heard.some((h) => h.includes("bueno"))) throw new Error("heard the owner before answering");
    if (owner.heard.some((h) => h.includes("[EN]"))) throw new Error("the owner heard their own words");
    // Someone without the right pass can't listen in.
    const spy = await relaySide(customerXml, theirs.sid, "0".repeat(64));
    await until("the stranger to be cut off", spy.isClosed);
    // 5. The customer hangs up: the owner is told, the call ends, nothing said is kept.
    await voice(theirs.StatusCallback, { CallSid: theirs.sid, CallStatus: "completed" });
    const bye = (await callsMade("change")).at(-1);
    if (bye.sid !== own.sid || !bye.Twiml.includes("colgó")) throw new Error(JSON.stringify(bye));
    const rows = await admin("phone_calls?customer_phone=eq.%2B19145550111&select=*", { rest: true });
    if (rows?.length !== 1 || rows[0].status !== "ended" || !rows[0].customer_answered_at) throw new Error(JSON.stringify(rows));
    for (const t of [rows[0].owner_timing, rows[0].customer_timing]) {
      if (!t.heard?.[0] || !t.translated?.[0] || !t.spoken?.[0] || /[a-z]/i.test(JSON.stringify(Object.values(t)))) throw new Error(`timing ${JSON.stringify(t)}`);
    }
    const lines = await admin(`call_lines?call_id=eq.${rows[0].id}&select=id`, { rest: true });
    if (lines.length) throw new Error("words from the call were kept");
    const cost = await admin(`usage_events?business_id=eq.${rows[0].business_id}&kind=eq.call&select=cost_micros`, { rest: true });
    if (cost?.length !== 1 || Number(cost[0].cost_micros) !== 168000) throw new Error(`cost ${JSON.stringify(cost)}`);
    owner.ws.close(); customer.ws.close();
  });

  await step("call-customer-calls-back", async () => {
    const incoming = `${BASE}/api/twilio/voice/incoming`;
    const stranger = await voice(incoming, { From: "+19145550999", To: "+19146476987", CallSid: "CAstranger", CallStatus: "ringing" });
    if (!stranger.includes("don't have a business") || !stranger.includes("Hangup")) throw new Error(stranger);
    if ((await fetch(incoming, { method: "POST", body: new URLSearchParams({ From: "+19145550111" }) })).status !== 403) throw new Error("took a call without Twilio's signature");
    const customerXml = await callsIn("+19145550111", "CAcallback1");
    if (!/Thanks for calling/.test(attr(customerXml, "welcomeGreeting") ?? "")) throw new Error(customerXml);
    const customer = await relaySide(customerXml, "CAcallback1");
    const own = (await callsMade("start")).at(-1);
    const ask = await voice(own.Url, { CallSid: own.sid, CallStatus: "in-progress" });
    if (!ask.includes("te está llamando")) throw new Error(ask);
    const owner = await relaySide(await voice(attr(ask, "action"), { CallSid: own.sid, Digits: "1", CallStatus: "in-progress" }), own.sid);
    await customer.hears("is on the line");
    customer.talk("Can you come earlier");
    await owner.hears("[ES] Can you come earlier");
    await voice(own.StatusCallback, { CallSid: own.sid, CallStatus: "completed" });
    if (!(await callsMade("change")).some((c) => c.sid === "CAcallback1" && c.Twiml.includes("has ended"))) throw new Error("the customer was left on the line");
    owner.ws.close(); customer.ws.close();
    // The customer hangs up while the owner's phone still rings: it stops ringing.
    await callsIn("+19145550111", "CAcallback3");
    const ringing = (await callsMade("start")).at(-1);
    const statusRes = await fetch(`${BASE}/api/twilio/voice/status`, { method: "POST", body: new URLSearchParams({ CallSid: "CAcallback3", CallStatus: "completed" }) });
    if (statusRes.status !== 403) throw new Error("ended a call without Twilio's signature");
    await voice(`${BASE}/api/twilio/voice/status`, { CallSid: "CAcallback3", CallStatus: "completed" });
    if (!(await callsMade("change")).some((c) => c.sid === ringing.sid && c.Status === "completed")) throw new Error("the owner's phone kept ringing");
    // The owner doesn't pick up: the customer is told, and the owner gets a WhatsApp.
    await callsIn("+19145550111", "CAcallback2");
    const second = (await callsMade("start")).at(-1);
    await voice(second.StatusCallback, { CallSid: second.sid, CallStatus: "no-answer" });
    if (!(await callsMade("change")).some((c) => c.sid === "CAcallback2" && c.Twiml.includes("answer right now"))) throw new Error("no answer wasn't told");
    if (!(await twilioSent()).some((m) => String(m.ContentVariables ?? "").includes("no contestaste"))) throw new Error("the owner wasn't told about the missed call");
  });

  await step("call-switch-languages", async () => {
    // The app is in Spanish, but the owner says they speak English on this call.
    await go(`/call?customer=${customerA}`);
    await page.getByTestId("call-languages").getByText("Tú hablas inglés").click();
    await shot("call-switch-languages");
    await page.getByRole("button", { name: "Llamar con traductor" }).click();
    await see("Tu teléfono está sonando");
    const own = (await callsMade("start")).at(-1);
    const ask = await voice(own.Url, { CallSid: own.sid, CallStatus: "in-progress" });
    if (!ask.includes("press one")) throw new Error(ask);
    const owner = await relaySide(await voice(attr(ask, "action"), { CallSid: own.sid, Digits: "1", CallStatus: "in-progress" }), own.sid);
    const theirs = (await callsMade("start")).at(-1);
    const customerXml = await voice(theirs.Url, { CallSid: theirs.sid, CallStatus: "in-progress" });
    if (attr(customerXml, "language") !== "es-US") throw new Error(customerXml);
    const customer = await relaySide(customerXml, theirs.sid);
    owner.talk("We start on Monday");
    await customer.hears("[ES] We start on Monday");
    customer.talk("Muy bien, gracias");
    await owner.hears("[EN] Muy bien, gracias");
    await voice(theirs.StatusCallback, { CallSid: theirs.sid, CallStatus: "completed" });
    owner.ws.close(); customer.ws.close();
    // Calling back keeps the languages of that call.
    const back = await callsIn("+19145550111", "CAcallback4");
    if (attr(back, "language") !== "es-US" || !back.includes("welcomeGreeting")) throw new Error(back);
    await voice(`${BASE}/api/twilio/voice/status`, { CallSid: "CAcallback4", CallStatus: "completed" });
    // The customer presses 1: English, like the owner on that call, so the two phones are just connected.
    const english = await callsIn("+19145550111", "CAcallback5", "1");
    if (!english.includes("<Dial")) throw new Error(english);
    await voice(`${BASE}/api/twilio/voice/status`, { CallSid: "CAcallback5", CallStatus: "completed" });
  });

  // ---------- An owner calls the Cuadrix number and leaves Lupe a message ----------
  const incomingUrl = `${BASE}/api/twilio/voice/incoming`;
  /** Calls, talks after the tone and hangs up. Twilio's part, with the recording's id deciding the words. */
  const leavesMessage = async (from, recording, xml, seconds = "8") => {
    const form = { From: from, To: "+19146476987", CallSid: `CA${recording}`, CallStatus: "completed", RecordingSid: recording, RecordingUrl: `${MOCK_TWILIO}/2010-04-01/Accounts/ACtest/Recordings/${recording}`, RecordingDuration: seconds };
    const done = attr(xml.slice(xml.indexOf("<Record")), "action");
    const thanks = await voice(done, form);
    if (!thanks.includes("Hangup")) throw new Error(thanks);
    // Twilio may ask twice.
    await voice(done, form);
  };
  const messageRow = (recording, ready) => until(`message ${recording}`, async () => {
    const rows = await admin(`problem_reports?select=*&recording_sid=eq.${recording}`, { rest: true });
    if (rows.length > 1) throw new Error("the message was saved twice");
    return rows[0] && ready(rows[0]) ? rows[0] : null;
  }, 30000);
  let ownerPhone = "";
  await step("phone-message-gets-the-steps", async () => {
    await go("/settings");
    const [b] = (await admin("businesses?select=name,phone&order=created_at", { rest: true })).filter((x) => /Rivera Painting/.test(x.name) && x.phone);
    ownerPhone = `+1${b.phone.replace(/\D/g, "").slice(-10)}`;
    const xml = await voice(incomingUrl, { From: ownerPhone, To: "+19146476987", CallSid: "CAREprices1", CallStatus: "ringing" });
    if (!xml.includes("el ayudante automático") || !xml.includes("Polly.Pedro-Neural") || !/<Record /.test(xml)) throw new Error(xml);
    await leavesMessage(ownerPhone, "REprices1", xml);
    const row = await messageRow("REprices1", (r) => r.told_by);
    if (row.status !== "fixed" || row.told_by !== "WhatsApp, email" || !row.reply.includes("Precios TEST") || row.callback_phone) throw new Error(JSON.stringify(row));
    const sent = await twilioSent();
    if (!sent.some((m) => String(m.To) === `whatsapp:${ownerPhone}` && JSON.parse(m.ContentVariables ?? "{}")["2"] === "Toca Ajustes y luego Precios TEST." && JSON.parse(m.ContentVariables)["3"] === "Cambia el precio y guarda.")) throw new Error("no answer in steps by WhatsApp");
    if (!sent.some((m) => m.email && m.text.includes("Precios TEST.\n2. Cambia") && m.text.includes("/help?link=1") && String(m.to) !== "mames@cuadrix.app")) throw new Error("no answer by email");
    if (!(await (await fetch(`${MOCK_TWILIO}/deleted`)).json()).some((u) => u.includes("REprices1"))) throw new Error("the recording was kept");
  });
  await step("phone-message-steps-before-meta-approves", async () => {
    await leavesMessage(ownerPhone, "REcardsteps1", await voice(incomingUrl, { From: ownerPhone, To: "+19146476987", CallSid: "CAREcardsteps1", CallStatus: "ringing" }));
    const row = await messageRow("REcardsteps1", (r) => r.told_by);
    if (row.told_by !== "WhatsApp, email") throw new Error(JSON.stringify(row));
    if (!(await twilioSent()).some((m) => JSON.parse(m.ContentVariables ?? "{}")["2"] === "1. Toca Ajustes TEST. 2. Toca Pagos. 3. Toca Conectar.")) throw new Error("the approved template wasn't used");
  });
  await step("phone-message-still-needs-help", async () => {
    await go("/help");
    const item = page.getByTestId("help-problems").locator("li").filter({ hasText: "Precios TEST" }).first();
    await item.getByTestId("still-need-help").click();
    await see("Le avisamos a una persona");
    await shot("help-still-needs-help");
    await messageRow("REprices1", (r) => r.status === "new" && r.reopened);
    await until("the alert", async () => (await twilioSent()).some((m) => m.email && m.text.includes("Still needs help after our answer")));
  });
  await step("phone-message-bug-and-refund", async () => {
    const ring = (sid) => voice(incomingUrl, { From: ownerPhone, To: "+19146476987", CallSid: sid, CallStatus: "ringing" });
    await leavesMessage(ownerPhone, "REbugsave1", await ring("CAREbugsave1"));
    const bug = await messageRow("REbugsave1", (r) => r.told_by);
    if (bug.status !== "new" || bug.kind !== "problem" || !bug.reply.includes("estamos revisando") || !bug.reply.includes("¿Qué botón tocaste TEST?") || bug.callback_phone) throw new Error(JSON.stringify(bug));
    await until("Claude's line", async () => (await twilioSent()).some((m) => m.line && m.text.includes("no sirve el botón de guardar")));
    await leavesMessage(ownerPhone, "RErefund1", await ring("CARErefund1"));
    const refund = await messageRow("RErefund1", (r) => r.told_by);
    if (!refund.reply.includes("te va a llamar") || refund.callback_phone !== ownerPhone) throw new Error(JSON.stringify(refund));
    // The words couldn't be made out: Michael still knows whom to call, and the recording stays.
    await leavesMessage(ownerPhone, "REbroken1", await ring("CAREbroken1"));
    const broken = await messageRow("REbroken1", (r) => r.told_by);
    if (!broken.summary.includes("couldn't be written down") || broken.callback_phone !== ownerPhone) throw new Error(JSON.stringify(broken));
    if ((await (await fetch(`${MOCK_TWILIO}/deleted`)).json()).some((u) => u.includes("REbroken1"))) throw new Error("the only copy was deleted");
    // Hung up at the tone: nothing to answer.
    await leavesMessage(ownerPhone, "REempty1", await ring("CAREempty1"), "2");
    await until("the empty message to go", async () => !(await admin("problem_reports?select=id&recording_sid=eq.REempty1", { rest: true })).length);
  });
  await step("phone-message-in-their-language", async () => {
    const saved = (lang) => until(`the app language ${lang}`, async () => (await admin(`businesses?select=app_lang&id=eq.${businessOfOwner}`, { rest: true }))[0].app_lang === lang);
    const [{ id: businessOfOwner, owner_language: signedUp }] = (await admin("businesses?select=id,name,phone,owner_language&order=created_at", { rest: true })).filter((x) => /Rivera Painting/.test(x.name) && x.phone);
    const ring = (sid) => voice(incomingUrl, { From: ownerPhone, To: "+19146476987", CallSid: sid, CallStatus: "ringing" });
    // The greeting follows the switch in the app.
    await go("/settings");
    await page.getByRole("button", { name: "EN", exact: true }).first().click();
    await saved("en");
    const english = await ring("CAREswitch1");
    if (!english.includes("automatic helper") || !english.includes("Para español, marca 2.")) throw new Error(english);
    // They speak Spanish after an English greeting: the answer is in Spanish, and so is what comes later.
    await leavesMessage(ownerPhone, "RErefund2", english);
    const spoke = await messageRow("RErefund2", (r) => r.told_by);
    if (!spoke.reply.includes("te va a llamar") || spoke.app_lang !== "es") throw new Error(JSON.stringify(spoke));
    // Key 2 changes the greeting to Spanish; a wrong key says it again.
    const spanish = await voice(attr(english, "action"), { From: ownerPhone, To: "+19146476987", CallSid: "CAREswitch1", Digits: "2" });
    if (!spanish.includes("el ayudante automático") || spanish.includes("<Gather")) throw new Error(spanish);
    if (!(await voice(attr(english, "action"), { From: ownerPhone, To: "+19146476987", CallSid: "CAREswitch1", Digits: "7" })).includes("automatic helper")) throw new Error("a wrong key changed the language");
    await leavesMessage(ownerPhone, "REenglish1", spanish);
    const other = await messageRow("REenglish1", (r) => r.told_by);
    if (!other.reply.includes("will call you back") || other.app_lang !== "en") throw new Error(JSON.stringify(other));
    // An owner who is also a customer: the menu changes too, and keeps it for the greeting.
    const [call] = await admin("phone_calls", { method: "POST", rest: true, body: { business_id: businessOfOwner, customer_id: customerA, direction: "out", owner_phone: "+19145550100", customer_phone: ownerPhone, owner_lang: "es", customer_lang: "en", status: "ended" } });
    const menu = await ring("CAREswitch2");
    if (!menu.includes("press 9") || !menu.includes("press 3.") || !menu.includes("Para español, marca 2.") || menu.includes("<Record")) throw new Error(menu);
    const key = (xml, Digits) => voice(attr(xml, "action"), { From: ownerPhone, To: "+19146476987", CallSid: "CAREswitch2", Digits });
    const menuEs = await key(menu, "2");
    if (!menuEs.includes("marca 9") || !menuEs.includes("For English, press 1.")) throw new Error(menuEs);
    if (!(await key(menuEs, "9")).includes("el ayudante automático")) throw new Error("the greeting lost the language");
    await admin(`phone_calls?id=eq.${call.id}`, { method: "DELETE", rest: true });
    await page.getByRole("button", { name: "ES", exact: true }).first().click();
    await saved("es");
    if ((await admin(`businesses?select=owner_language&id=eq.${businessOfOwner}`, { rest: true }))[0].owner_language !== signedUp) throw new Error("the language for translations changed");
  });
  await step("phone-message-unknown-number", async () => {
    const menu = await voice(incomingUrl, { From: "+19145550998", To: "+19146476987", CallSid: "CAREstranger1", CallStatus: "ringing" });
    if (/<Record/.test(menu)) throw new Error("an unknown number can leave a message without pressing a key");
    const xml = await voice(attr(menu, "action"), { From: "+19145550998", To: "+19146476987", CallSid: "CAREstranger1", Digits: "1" });
    if (!xml.includes("automatic helper")) throw new Error(xml);
    await leavesMessage("+19145550998", "REstranger1", xml);
    const row = await messageRow("REstranger1", (r) => r.told_by);
    if (row.business_id || row.told_by !== "WhatsApp" || !row.reply.includes("will call you back")) throw new Error(JSON.stringify(row));
  });

  /** A customer's text (SMS), signed the way Twilio signs it. */
  async function customerTexts(from, body, sid) {
    const url = `${BASE}/api/twilio/sms`;
    const params = { From: from, To: "+19146476987", Body: body, MessageSid: sid, NumMedia: "0" };
    const data = Object.keys(params).sort().reduce((acc, k) => acc + k + params[k], url);
    const signature = createHmac("sha1", process.env.TWILIO_AUTH_TOKEN || "test-token").update(data).digest("base64");
    return fetch(url, { method: "POST", headers: { "x-twilio-signature": signature, "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params) });
  }
  await step("sms-owner-cannot-opt-in-for-customer", async () => {
    await go(`/e/${estimateToken}`);
    await page.getByTestId("text-optin").waitFor();
    if (!(await page.getByTestId("text-optin").locator('input[name="agree"]').isDisabled())) throw new Error("the owner can tick the customer's text box");
  });
  await step("sms-customer-opts-in-on-estimate-page", async () => {
    const customer = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1 });
    const p = await customer.newPage();
    await p.goto(`${BASE}/e/${estimateToken}`, { waitUntil: "networkidle" });
    const box = p.getByTestId("text-optin");
    if (await box.locator('input[name="agree"]').isChecked()) throw new Error("the text box starts checked");
    await see("Msg & data rates may apply", p);
    await box.getByText("Text me about this job").click();
    if ((await p.inputValue("#optin-phone")) !== "(914) 555-0111") throw new Error("the customer's number isn't filled in");
    // The opt-in as carriers see it (10DLC campaign "proof of consent"): public/legal/text-opt-in.png comes from this.
    await box.screenshot({ path: path.join(OUT, "text-opt-in-form.png") });
    await box.getByRole("button", { name: "Save" }).click();
    await see("You're signed up for texts about this job", p);
    await p.screenshot({ path: path.join(OUT, `${String(++shotNo).padStart(2, "0")}-customer-text-optin.png`), fullPage: true });
    await p.reload({ waitUntil: "networkidle" });
    await see("You get texts about this job at (914) 555-0111", p);
    await customer.close();
    const welcome = (await twilioSent()).filter((m) => m.To === "+19145550111" && /You're signed up for texts/.test(m.Body ?? ""));
    if (welcome.length !== 1) throw new Error(`expected 1 confirmation text, got ${welcome.length}`);
  });
  await step("twilio-webhooks-refuse-non-form-posts-quietly", async () => {
    // A bot or scanner posting JSON or nothing must get a quiet 403, not a crash (and no error alert).
    for (const route of ["sms", "whatsapp", "status"]) {
      for (const init of [{ body: JSON.stringify({ From: "+19145550111" }), headers: { "content-type": "application/json" } }, {}]) {
        const res = await fetch(`${BASE}/api/twilio/${route}`, { method: "POST", ...init });
        if (res.status !== 403) throw new Error(`/api/twilio/${route} answered ${res.status} to a non-form post`);
      }
    }
  });
  await step("sms-forged-text-refused", async () => {
    const res = await fetch(`${BASE}/api/twilio/sms`, { method: "POST", body: new URLSearchParams({ From: "+19145550111", Body: "fake", MessageSid: "SMfake2" }) });
    if (res.status !== 403) throw new Error(`a text without Twilio's signature got ${res.status}`);
  });
  await step("sms-customer-text-arrives-translated", async () => {
    const res = await customerTexts("+19145550111", "Can you text me the start time?", `SMtext${run}`);
    if (!res.ok) throw new Error(`webhook answered ${res.status}`);
    await go(`/messages/${customerA}`);
    await see("[ES] Can you text me the start time?");
    await see("Te escribió por texto");
    await see("📱 Texto");
  });
  await step("sms-owner-answers-by-text", async () => {
    await go(`/messages/${customerA}`);
    await page.fill('textarea[name="text"]', "Empezamos a las 8");
    await tap(/^Enviar$/);
    await see("[EN] Empezamos a las 8");
    await see("que no lleva notas de voz");
    const last = (await twilioSent()).at(-1);
    if (last?.To !== "+19145550111" || !/via Cuadrix: \[EN\] Empezamos a las 8/.test(last.Body ?? "")) throw new Error(`expected a text, got ${JSON.stringify(last)}`);
    await page.screenshot({ path: path.join(OUT, `${String(++shotNo).padStart(2, "0")}-sms-chat.png`), fullPage: true });
  });
  await step("sms-stop-means-no-more-texts", async () => {
    await customerTexts("+19145550111", "STOP", `SMstop${run}`);
    await go(`/messages/${customerA}`);
    await page.fill('textarea[name="text"]', "Gracias");
    await tap(/^Enviar$/);
    await see("[EN] Gracias");
    const last = (await twilioSent()).at(-1);
    if (last?.To === "+19145550111") throw new Error("texted after STOP");
    // Back on, so the rest of the run is unchanged.
    await customerTexts("+19145550111", "START", `SMstart${run}`);
    await customerWrites("+19145550111", "ok", `SMwa${run}`);
  });
}

await step("estimate-customer-view-bar", async () => {
  await go(`/estimates/${estimateId}`);
  if (await page.getByTestId("share-more").count()) await unfold("share-more");
  await link(/Vista del cliente/);
  await page.waitForURL(/\/e\//);
  await see("Estimate");
  await see("Vista del cliente");
});

await step("owner-opening-customer-link-sees-no-owner-bar", async () => {
  // Like the owner opening the link from WhatsApp on their own phone: it looks like the customer's page.
  await go(`/e/${estimateToken}`);
  await see("Estimate");
  if ((await page.innerText("body")).includes("Vista del cliente")) throw new Error("owner bar shown outside the app");
});

await step("customer-accepts-from-link", async () => {
  const customer = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1, timezoneId: "America/New_York" });
  const p = await customer.newPage();
  p.on("pageerror", (e) => problems.push(`customer page error: ${e.message}`));
  await fakeVoice(p);
  await p.addInitScript(() => { window.__voiceMs = 30; });
  await p.goto(`${BASE}/e/${estimateToken}`, { waitUntil: "networkidle" });
  // Nothing to type: her name goes in with one tap, and the terms can be heard.
  await p.getByTestId("listen-part").click();
  await said(p, "My electronic signature counts the same");
  await p.getByTestId("name-tap").click();
  if ((await p.inputValue("#name")) !== "Jane Testcustomer") throw new Error("name not filled in with a tap");
  // The tap only fills the name: without her own check mark, nothing is accepted.
  await p.getByRole("button", { name: /Accept and sign/ }).click();
  await p.waitForTimeout(1000);
  const [unsigned] = await admin(`estimates?select=status&id=eq.${estimateId}`, { rest: true });
  if (unsigned.status === "accepted") throw new Error("accepted without consent");
  await p.getByLabel("I agree to sign electronically").check();
  await p.getByRole("button", { name: /Accept|Aceptar/ }).first().click();
  await see("Next, we'll send you an invoice to get started", p);
  // The owner's logo is on the customer's estimate, with the small Cuadrix mark below.
  if (!(await p.locator('article img[src*="/storage/v1/object/public/logos/"]').count())) throw new Error("no logo on the customer's estimate");
  await see("via Cuadrix", p);
  await p.reload({ waitUntil: "networkidle" });
  await see("Accepted by Jane Testcustomer", p);
  await see("Signed electronically", p);
  await see("Once it's paid, we'll schedule the work", p);
  await p.screenshot({ path: path.join(OUT, `${String(++shotNo).padStart(2, "0")}-customer-accepted.png`), fullPage: true });
  await customer.close();
  await go(`/estimates/${estimateId}`);
  await see("Aceptado");
});

/** The alert emails the owner got about signatures. */
const ownerAlerts = async () => (MOCK_TWILIO ? await (await fetch(`${MOCK_TWILIO}/sent`)).json() : []).filter((m) => m.email && m.to?.[0] === EMAIL);
await step("owner-is-told-the-estimate-was-signed", async () => {
  await go("/home");
  await page.locator(`[data-testid="home-signed"] a[href="/estimates/${estimateId}"]`).waitFor();
  await see("firmó y aceptó");
  if (MOCK_TWILIO) {
    const mail = (await ownerAlerts()).at(-1);
    if (!mail || !mail.subject.includes("Estimado aceptado") || !mail.text.includes(`/estimates/${estimateId}?link=1`)) throw new Error(`alert email: ${JSON.stringify(mail)}`);
  }
});

await step("signing-again-keeps-the-new-signature", async () => {
  // As after "change and send again": open for an answer, with the first signature still on it.
  await admin(`estimates?id=eq.${estimateId}`, { method: "PATCH", rest: true, body: { status: "sent", responded_at: null, responder_name: "", signature_consent_at: "2026-01-02T12:00:00Z", signer_initials: "OLD" } });
  const customer = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1, timezoneId: "America/New_York" });
  const p = await customer.newPage();
  await p.goto(`${BASE}/e/${estimateToken}`, { waitUntil: "networkidle" });
  await p.getByTestId("name-tap").click();
  await p.getByLabel("I agree to sign electronically").check();
  await p.getByRole("button", { name: /Accept and sign/ }).click();
  await see("Next, we'll send you an invoice to get started", p);
  await customer.close();
  const [row] = await admin(`estimates?select=status,signature_consent_at,signer_initials&id=eq.${estimateId}`, { rest: true });
  if (row.status !== "accepted" || row.signer_initials !== "JT" || row.signature_consent_at.startsWith("2026-01-02")) throw new Error(`the old signature stayed: ${JSON.stringify(row)}`);
});

await step("phone-alerts-on-and-off", async () => {
  if (!MOCK_TWILIO) return;
  const pushes = async () => (await (await fetch(`${MOCK_TWILIO}/sent`)).json()).filter((m) => m.webpush);
  const main = page;
  await ctx.grantPermissions(["notifications"]);
  page = await ctx.newPage();
  watch(page);
  try {
    // Stand-ins for the phone: it hasn't been asked yet, says yes, and gives an address at the test's push service.
    await page.addInitScript((origin) => {
      window.name = "ask-alerts";
      if (!sessionStorage.getItem("cleared")) { localStorage.removeItem("cuadrix_push_asked"); sessionStorage.setItem("cleared", "1"); }
      const said = () => sessionStorage.getItem("allowed") || "default";
      Object.defineProperty(Notification, "permission", { get: said });
      Notification.requestPermission = async () => { sessionStorage.setItem("allowed", "granted"); return "granted"; };
      const keys = { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" };
      PushManager.prototype.subscribe = async function (o) {
        if (!o.userVisibleOnly || !o.applicationServerKey) throw new Error("bad subscribe");
        return { toJSON: () => ({ endpoint: `${origin}/webpush/phone1`, keys }) };
      };
    }, new URL(MOCK_TWILIO).origin);
    await go("/home");
    await page.getByTestId("push-ask").waitFor();
    await shot("alerts-question", true);
    const before = (await pushes()).length;
    await tap(/^Activar avisos$/);
    await page.getByTestId("push-ask").waitFor({ state: "detached" });
    const rows = async () => admin("push_devices?select=platform,lang,p256dh&platform=eq.web", { rest: true });
    if ((await rows()).length !== 1) throw new Error(`saved phones: ${JSON.stringify(await rows())}`);
    for (let i = 0; i < 20 && (await pushes()).length === before; i++) await page.waitForTimeout(250);
    const hello = (await pushes()).at(-1);
    if (!hello || hello.encoding !== "aes128gcm" || !/^vapid t=.+k=/.test(hello.auth) || hello.urgency !== "high") throw new Error(`first alert: ${JSON.stringify(hello)}`);
    // A customer saying no reaches the phone too.
    const [other] = await admin(`estimates?select=id,public_token,status&id=eq.${estimateId}`, { rest: true });
    await admin(`estimates?id=eq.${other.id}`, { method: "PATCH", rest: true, body: { status: "sent" } });
    const customer = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1 });
    const p = await customer.newPage();
    await p.goto(`${BASE}/e/${other.public_token}`, { waitUntil: "networkidle" });
    await p.getByTestId("name-tap").click();
    await p.getByLabel("I agree to sign electronically").check();
    await p.getByRole("button", { name: /Accept and sign/ }).click();
    await see("Next, we'll send you an invoice to get started", p);
    await customer.close();
    for (let i = 0; i < 20 && (await pushes()).length === before + 1; i++) await page.waitForTimeout(250);
    if ((await pushes()).length !== before + 2) throw new Error(`alerts sent: ${(await pushes()).length - before}, expected 2`);
    // What the phone does with one: shows it, with the words and the screen to open.
    // (The test browser never allows real ones, so this catches it at the last step.)
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => null));
    const worker = ctx.serviceWorkers().find((w) => w.url().endsWith("/sw.js"));
    if (!worker) throw new Error("no service worker");
    const shown = await worker.evaluate(async () => {
      const got = [];
      self.registration.showNotification = async (title, o) => { got.push({ title, url: o.data.url }); };
      self.dispatchEvent(new PushEvent("push", { data: JSON.stringify({ title: "Firmó TEST", body: "x", url: "/estimates" }) }));
      self.dispatchEvent(new PushEvent("push", { data: "not json" }));
      await new Promise((r) => setTimeout(r, 200));
      return got;
    });
    if (shown[0]?.title !== "Firmó TEST" || shown[0].url !== "/estimates" || shown[1]?.title !== "Cuadrix") throw new Error(`shown: ${JSON.stringify(shown)}`);
    // Off again, in Settings.
    await go("/settings");
    await unfold("settings-customers");
    await page.locator('[data-testid="phone-alerts"][data-state="on"]').waitFor();
    await tap(/^Desactivar avisos$/);
    await page.locator('[data-testid="phone-alerts"][data-state="off"]').waitFor();
    if ((await rows()).length) throw new Error("the phone stayed saved after turning alerts off");
    await go("/home");
    if (await page.getByTestId("push-ask").count()) throw new Error("asked again");
  } finally {
    await page.close();
    page = main;
  }
});

// ---------- jobs, schedule and crew (0021) ----------
let jobId, inviteLink;
await step("team-add-crew-member", async () => {
  await go("/team");
  await page.locator('[data-testid="crew-tabs"] a[href="/team"][aria-current="page"]').waitFor();
  await page.fill("#crew-name", "Pedro Crew TEST");
  await page.fill("#crew-phone", "(914) 555-0177");
  await page.fill("#crew-hourly", "25");
  await tap(/Agregar al equipo/);
  await see("Pedro Crew TEST");
  await see("Sin app");
});

await step("team-invite-link", async () => {
  await tap(/Darle la app/);
  await page.getByTestId("crew-invite-link").waitFor();
  inviteLink = await page.getByTestId("crew-invite-link").inputValue();
  if (!/\/unirse\/[A-Za-z0-9_-]{32}$/.test(inviteLink)) throw new Error(`bad invite link ${inviteLink}`);
  await see("Invitado");
});

/** The same page with the app switched to English, then back to Spanish. */
async function inEnglish(fn) {
  const flip = async (to) => {
    await page.getByRole("button", { name: to, exact: true }).first().click();
    await page.waitForFunction((l) => document.documentElement.lang === l, to.toLowerCase());
    await page.waitForLoadState("networkidle");
  };
  await flip("EN");
  await fn();
  await flip("ES");
}
await step("deposit-invoice", async () => {
  await go(`/estimates/${estimateId}`);
  await page.locator('[data-testid="next-step"][data-step="bill"]').waitFor();
  await see("Ahora: pide el depósito");
  // Nobody schedules before the money is in, not even with the address of the form.
  if (await page.getByTestId("schedule-job").count()) throw new Error("schedule button before the deposit");
  await page.goto(`${BASE}/schedule/new?estimate=${estimateId}`, { waitUntil: "networkidle" });
  if (!page.url().includes(`/estimates/${estimateId}`)) throw new Error("the job form opened before the deposit was paid");
  await shot("steps-ask-deposit");
  await inEnglish(async () => {
    await see("Next: ask for the deposit");
    await page.getByRole("button", { name: /Create deposit invoice/ }).waitFor();
    await shot("steps-ask-deposit-en", true);
  });
  await page.locator('label:has(input[name="percent"][value="50"])').click();
  await tap(/Crear factura de depósito/);
  await page.waitForURL(/\/invoices\//);
  invoiceId = page.url().split("/").pop();
  await see("Factura");
  if (await page.getByTestId("schedule-job").count()) throw new Error("schedule button on an unpaid invoice");
  await go(`/estimates/${estimateId}`);
  await see("Ahora: manda la factura de");
  await shot("steps-send-deposit");
  await inEnglish(async () => {
    await see("Next: send the");
    await see("They paid me: record it");
    await shot("steps-send-deposit-en", true);
  });
  const customer = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1 });
  const p = await customer.newPage();
  await p.goto(`${BASE}/e/${estimateToken}`, { waitUntil: "networkidle" });
  await see("Your invoice is ready. Once it's paid, we'll schedule the work.", p);
  await see("View and pay invoice", p);
  await customer.close();
});

await step("invoice-customer-view", async () => {
  await go(`/invoices/${invoiceId}`);
  if (await page.getByTestId("share-more").count()) await unfold("share-more");
  await link(/Vista del cliente/);
  await page.waitForURL(/\/i\//);
  await page.locator('article img[src*="/logos/"]').first().waitFor({ timeout: 10000 });
});

await step("mark-deposit-paid-zelle", async () => {
  // From the estimate, one tap opens the invoice with the payment form already open.
  await go(`/estimates/${estimateId}`);
  await page.getByTestId("record-payment").click();
  await page.waitForURL(/\/invoices\/.*anotar=1/);
  await page.locator("#method").waitFor();
  await page.selectOption("#method", "zelle");
  await page.fill("#note", "Zelle TEST");
  await tap(/Anotar pago recibido|Marcar como pagada/);
  await see("Zelle");
  await page.getByTestId("schedule-job").waitFor();
  const customer = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1 });
  const p = await customer.newPage();
  await p.goto(`${BASE}/e/${estimateToken}`, { waitUntil: "networkidle" });
  await see("We received your payment. We'll be in touch to schedule the work.", p);
  await see("View invoice", p);
  await p.screenshot({ path: path.join(OUT, `${String(++shotNo).padStart(2, "0")}-customer-paid-next.png`), fullPage: true });
  await customer.close();
});

await step("schedule-job-from-accepted-estimate", async () => {
  await go(`/estimates/${estimateId}`);
  await see("Ahora agenda el trabajo.");
  await shot("steps-schedule");
  await inEnglish(async () => {
    await see("Now schedule the job.");
    await shot("steps-schedule-en", true);
  });
  await page.getByTestId("schedule-job").click();
  await page.waitForURL(/\/schedule\/new/);
  if (!(await page.inputValue("#title"))) throw new Error("title not filled from the estimate");
  if (await page.inputValue("#day")) throw new Error("the app guessed the day");
  await page.fill("#day", new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" }));
  await page.locator('label:has-text("Pedro Crew TEST")').click();
  await page.fill("#notes", "Llave debajo del tapete TEST");
  await tap(/Guardar/);
  await page.waitForURL(/\/schedule\/[0-9a-f-]{36}/);
  jobId = page.url().split("/").pop().split("?")[0];
  await see("Trabajo agendado");
  await see("Pedro Crew TEST");
  // The crew's message carries its own map link, to the customer's whole address.
  const notice = new URL(await page.getByTestId("job-notify-crew").getAttribute("href")).searchParams.get("text") ?? "";
  if (!notice.includes(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent("12 Main Street, White Plains, NY 10601")}`)) throw new Error(`no map link for the crew: ${notice}`);
});

await step("schedule-job-by-hand-address-and-price", async () => {
  const full = "12 Main Street, White Plains, NY 10601";
  await go("/schedule/new");
  const customer = page.locator("#customer_id");
  const jane = await customer.locator("option", { hasText: "Jane Testcustomer" }).first().getAttribute("value");
  // Picking the customer brings their whole address, also over the street-only one an iPhone fills in.
  await customer.selectOption(jane);
  await page.waitForFunction((a) => document.querySelector("#address").value === a, full);
  await customer.selectOption("");
  await page.waitForFunction(() => document.querySelector("#address").value === "");
  await page.fill("#address", "12 Main Street");
  await customer.selectOption(jane);
  await page.waitForFunction((a) => document.querySelector("#address").value === a, full);
  // A different address the owner wrote stays.
  await page.fill("#address", "9 Other Rd, Rye, NY 10580");
  await customer.selectOption("");
  await customer.selectOption(jane);
  if ((await page.inputValue("#address")) !== "9 Other Rd, Rye, NY 10580") throw new Error("the owner's own address was replaced");
  // Only the street, typed after choosing the customer: the saved job still has the whole address.
  await page.fill("#address", "12 Main Street");
  await page.fill("#title", "Cerca TEST");
  // The iPhone also puts the street in the notes: not saved as a note.
  await page.fill("#notes", "12 Main St");
  await page.fill("#quoted", "9800");
  await page.locator("#quoted").blur();
  if ((await page.inputValue("#quoted")) !== "9,800") throw new Error("no comma in the job price");
  await page.locator("#title").click();
  await page.screenshot({ path: "e2e/shots/job-form-price.png" });
  await tap(/Guardar/);
  await page.waitForURL(/\/schedule\/[0-9a-f-]{36}/);
  await see(full);
  await see("$9,800.00");
  if (await page.getByText("12 Main St", { exact: true }).count()) throw new Error("the street was saved as a note");
  await go(`${new URL(page.url()).pathname}/edit`);
  if ((await page.inputValue("#quoted")) !== "9,800" || (await page.inputValue("#address")) !== full) throw new Error("price or address changed on edit");
  // Not left on the agenda: later steps open the first job of the day.
  await page.goBack();
  page.once("dialog", (d) => d.accept());
  await tap(/Borrar|Eliminar/);
  await page.waitForURL(/\/schedule$/);
});

await step("tell-customer-the-day", async () => {
  const [mine] = await admin(`jobs?select=business_id,customer_id&id=eq.${jobId}`, { rest: true });
  const job = (day) => admin("jobs", { method: "POST", rest: true, body: { ...mine, title: "Aviso TEST", day, start_time: "08:00", address: "12 Main Street, White Plains, NY 10601" } });
  const [soon] = await job("2099-01-05");
  await go(`/schedule/${soon.id}`);
  // The owner's app is in Spanish; Jane reads English.
  const text = new URL(await page.getByTestId("tell-customer-wa").getAttribute("href")).searchParams.get("text") ?? "";
  if (!text.startsWith("Hi Jane") || !text.includes("January 5, 2099 at 8:00")) throw new Error(`customer notice wrong: ${text}`);
  await shot("tell-customer");
  const [past] = await job("2026-01-05");
  await go(`/schedule/${past.id}`);
  await see("Esa fecha y hora ya pasó");
  if (await page.getByTestId("tell-customer-wa").count()) throw new Error("offers to announce a day that already passed");
  await admin(`jobs?id=in.(${soon.id},${past.id})`, { method: "DELETE", rest: true });
});

await step("customer-is-emailed-when-scheduled-moved-and-canceled", async () => {
  const mails = async () => (MOCK_TWILIO ? await (await fetch(`${MOCK_TWILIO}/sent`)).json() : []).filter((m) => m.email && m.to?.[0] === "jane@example.com" && /your job/.test(m.subject));
  const expect = async (n, words) => {
    const all = await mails();
    if (all.length !== n || (words && !all.at(-1).text.includes(words))) throw new Error(`expected ${n} emails, the last with "${words}": ${JSON.stringify(all.map((m) => m.text))}`);
  };
  const start = (await mails()).length;
  await go("/schedule/new");
  await page.fill("#title", "Correo TEST");
  const jane = await page.locator("#customer_id option", { hasText: "Jane Testcustomer" }).first().getAttribute("value");
  await page.selectOption("#customer_id", jane);
  await page.fill("#day", "2099-03-09");
  await tap(/Guardar/);
  await page.waitForURL(/\/schedule\/[0-9a-f-]{36}/);
  const id = new URL(page.url()).pathname.split("/").pop();
  await page.getByTestId("customer-emailed").waitFor();
  await shot("customer-emailed");
  await inEnglish(async () => {
    await see("We emailed the confirmation to Jane");
    await page.getByTestId("tell-customer").scrollIntoViewIfNeeded();
    await page.getByTestId("tell-customer").screenshot({ path: path.join(OUT, "tell-customer-en.png") });
  });
  await expect(start + 1, "Your job is scheduled for March 9, 2099 at 8:00");
  // New notes are not news. A new day is.
  await go(`/schedule/${id}/edit`);
  await page.fill("#notes", "Nota TEST");
  await tap(/Guardar/);
  await page.waitForURL(new RegExp(`/schedule/${id}$`));
  await expect(start + 1);
  await go(`/schedule/${id}/edit`);
  await page.fill("#day", "2099-03-10");
  await tap(/Guardar/);
  await page.waitForURL(new RegExp(`/schedule/${id}$`));
  await expect(start + 2, "Your job was moved. The new date is March 10, 2099");
  await tap(/Cancelar trabajo|Cancelar/);
  await page.getByRole("button", { name: /Volver a agendar/ }).first().waitFor();
  await expect(start + 3, "Your job on March 10, 2099 at 8:00");
  // Deleting a job already canceled says nothing more.
  page.once("dialog", (d) => d.accept());
  await tap(/Borrar|Eliminar/);
  await page.waitForURL(/\/schedule$/);
  await expect(start + 3);
});

// The customer only asks: the job moves when the owner picks the new day.
await step("customer-needs-to-reschedule", async () => {
  const mails = async () => (MOCK_TWILIO ? await (await fetch(`${MOCK_TWILIO}/sent`)).json() : []).filter((m) => m.email);
  const toJane = async () => (await mails()).filter((m) => m.to?.[0] === "jane@example.com" && /your job/.test(m.subject));
  const start = (await toJane()).length;
  await go("/schedule/new");
  await page.fill("#title", "Mover TEST");
  await page.selectOption("#customer_id", await page.locator("#customer_id option", { hasText: "Jane Testcustomer" }).first().getAttribute("value"));
  await page.fill("#day", "2099-04-06");
  await tap(/Guardar/);
  await page.waitForURL(/\/schedule\/[0-9a-f-]{36}/);
  const id = new URL(page.url()).pathname.split("/").pop();
  const job = async () => (await admin(`jobs?select=*&id=eq.${id}`, { rest: true }))[0];
  const { public_token: token } = await job();
  await page.getByTestId("customer-emailed").waitFor();
  if (MOCK_TWILIO) {
    const mail = (await toJane()).at(-1);
    if (!mail.text.includes(`Need to reschedule? Ask here: `) || !mail.text.includes(`/j/${token}`) || !/>Need to Reschedule</.test(mail.html)) throw new Error(`no reschedule button: ${mail.text}`);
    // "Email it again": the same news, once more, and not twice for two quick taps.
    await admin(`jobs?id=eq.${id}`, { method: "PATCH", rest: true, body: { told_at: new Date(Date.now() - 3600_000).toISOString() } });
    await page.reload({ waitUntil: "networkidle" });
    const again = page.getByTestId("email-again");
    await again.getByText("jane@example.com").waitFor();
    await again.getByRole("button").click();
    await see("Correo enviado");
    await inEnglish(async () => {
      await page.getByTestId("email-again").getByRole("button", { name: "Email it again" }).waitFor();
      await page.getByTestId("tell-customer").screenshot({ path: path.join(OUT, "email-again-en.png") });
    });
    const after = await toJane();
    if (after.length !== start + 2 || after.at(-1).text !== mail.text) throw new Error(`email again sent ${after.length - start}`);
    await page.getByTestId("email-again").getByRole("button").click();
    await see("El correo ya salió hace un momento");
    if (await page.getByText("El correo no salió").count()) throw new Error("says the email failed when it went out");
    await inEnglish(async () => {
      await page.goto(`${page.url().split(/[?#]/)[0]}?correo=already`, { waitUntil: "networkidle" });
      await page.getByTestId("tell-customer").screenshot({ path: path.join(OUT, "email-already-en.png") });
    });
    if ((await toJane()).length !== start + 2) throw new Error("two quick taps sent two emails");
  }
  const customer = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1, timezoneId: "America/New_York" });
  const c = await customer.newPage();
  try {
    await c.goto(`${BASE}/j/${token}`, { waitUntil: "networkidle" });
    await c.getByText("April 6, 2099").waitFor();
    const form = c.getByTestId("reschedule-form");
    await form.getByRole("heading", { name: /Need to Reschedule/ }).waitFor();
    await c.screenshot({ path: path.join(OUT, "customer-reschedule.png"), fullPage: true });
    await form.getByRole("button", { name: "Send my request" }).click();
    await c.getByText("Pick a day or tell us what works better.").waitFor();
    await form.locator("#day").fill("2099-04-09");
    await form.locator("#note").fill("Afternoons are better TEST");
    await form.getByRole("button", { name: "Send my request" }).click();
    await c.getByTestId("job-note").getByText("you need another day").waitFor();
    if (await c.getByTestId("reschedule-form").count()) throw new Error("can ask twice");
    await c.screenshot({ path: path.join(OUT, "customer-reschedule-sent.png"), fullPage: true });
    const asked = await job();
    if (asked.day !== "2099-04-06" || asked.resched_day !== "2099-04-09" || !asked.resched_at) throw new Error(`the job moved or the request is missing: ${JSON.stringify(asked)}`);
    // The owner sees it on Home, on the calendar and on the job, in the language of the app.
    await go("/home");
    await page.getByText("Jane necesita cambiar el día").or(page.getByText("Jane Testcustomer necesita cambiar el día")).first().waitFor();
    await shot("home-reschedule");
    await go(`/schedule/${id}`);
    const request = page.getByTestId("reschedule-request");
    await request.getByText("9 de abril de 2099").waitFor();
    await shot("job-reschedule");
    await inEnglish(async () => {
      await see("Jane needs to reschedule");
      await page.screenshot({ path: path.join(OUT, "job-reschedule-en.png") });
    });
    // "Keep the same day" only clears the request; the customer can ask again.
    await page.getByTestId("reschedule-request").getByRole("button", { name: /Dejar el mismo día/ }).click();
    await page.getByTestId("reschedule-request").waitFor({ state: "detached" });
    if ((await job()).day !== "2099-04-06") throw new Error("keeping the day moved the job");
    // In Spanish, for a customer who reads Spanish.
    await admin(`customers?id=eq.${asked.customer_id}`, { method: "PATCH", rest: true, body: { language: "es" } });
    await c.goto(`${BASE}/j/${token}`, { waitUntil: "networkidle" });
    await c.getByRole("heading", { name: /Necesito cambiar el día/ }).waitFor();
    await c.screenshot({ path: path.join(OUT, "customer-reschedule-es.png"), fullPage: true });
    await c.locator("#day").fill("2099-04-10");
    await c.getByRole("button", { name: "Enviar mi solicitud" }).click();
    await c.getByTestId("job-note").getByText("necesita otro día").waitFor();
    await admin(`customers?id=eq.${asked.customer_id}`, { method: "PATCH", rest: true, body: { language: "en" } });
    // Picking the new day: already filled in, the request is gone and the customer hears it.
    await go(`/schedule/${id}`);
    await page.getByTestId("reschedule-request").getByRole("link", { name: /Elegir el día nuevo/ }).click();
    await page.waitForURL(/\/edit\?dia=2099-04-10/);
    if ((await page.inputValue("#day")) !== "2099-04-10") throw new Error("the day they asked for isn't filled in");
    await tap(/Guardar/);
    await page.waitForURL(new RegExp(`/schedule/${id}$`));
    if (await page.getByTestId("reschedule-request").count() || (await job()).resched_at) throw new Error("the request is still there after moving the job");
    if (MOCK_TWILIO) {
      const last = (await toJane()).at(-1);
      if (!last.text.includes("The new date is April 10, 2099")) throw new Error(`customer not told the new day: ${last.text}`);
      const alerts = (await mails()).filter((m) => /cambiar el día|Reschedule/.test(m.subject));
      // The button in the alert: signed out (the browser on an iPhone), it asks to sign in and remembers the job.
      if (!/its icon|su ícono/.test(alerts[0]?.html ?? "")) throw new Error("the alert email doesn't say to open the app from its icon");
      const href = alerts[0].html.match(/href="([^"]+)"/)[1].replace(/&amp;/g, "&");
      await c.goto(BASE + new URL(href).pathname + new URL(href).search, { waitUntil: "networkidle" });
      if (new URL(c.url()).searchParams.get("next") !== `/schedule/${id}`) throw new Error(`signing in doesn't lead to the job: ${c.url()}`);
      await c.getByTestId("login-icon-hint").waitFor();
      await c.screenshot({ path: path.join(OUT, "login-icon-hint.png") });
      if (alerts.length !== 2) throw new Error(`owner alerts: ${JSON.stringify((await mails()).map((m) => m.subject))}`);
    }
    await admin(`jobs?id=eq.${id}`, { method: "PATCH", rest: true, body: { status: "canceled" } });
    await c.goto(`${BASE}/j/${token}`, { waitUntil: "networkidle" });
    await c.getByText("This job was canceled.").first().waitFor();
    await c.goto(`${BASE}/j/abcdefghjkmnpqrs`, { waitUntil: "networkidle" });
    await c.getByText("This link isn't valid anymore").waitFor();
  } finally {
    await customer.close();
    await admin(`jobs?id=eq.${id}`, { method: "DELETE", rest: true });
  }
});

await step("shopping-list-from-estimate", async () => {
  await go(`/estimates/${estimateId}`);
  await page.getByTestId("estimate-shopping").click();
  await page.waitForURL(/\/shopping$/);
  const list = page.getByTestId("shopping-list");
  await see("Masilla TEST (tubo)");
  await list.locator('input[type="checkbox"]').first().check();
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForFunction(() => document.querySelector('[data-testid="shopping-list"] input[type="checkbox"]')?.checked === true, null, { timeout: 5000 })
    .catch(() => { throw new Error("checked line not remembered"); });
  const text = page.getByTestId("shopping-text");
  if (!(await text.innerText()).startsWith("Materials list from Rivera Painting TEST")) throw new Error("store list isn't in English");
  await page.getByRole("button", { name: /Para mi gente/ }).click();
  if (!(await text.innerText()).includes("Lista de materiales de Rivera Painting TEST")) throw new Error("crew list isn't in Spanish");
  if (!(await text.innerText()).includes("× Masilla TEST (tubo)")) throw new Error("own item missing from the list");
  const wa = await page.getByRole("link", { name: /WhatsApp/ }).getAttribute("href");
  if (!wa?.startsWith("https://wa.me/?text=Lista")) throw new Error(`WhatsApp link wrong: ${wa}`);
  await go(`/schedule/${jobId}`);
  await page.getByTestId("job-shopping").waitFor();
});

await step("schedule-week-and-home", async () => {
  await go("/schedule");
  // The week: today's job with who is going, and + on a day opens the form with that date.
  await page.getByTestId("week-list").getByTestId("week-job").filter({ hasText: "Pedro" }).first().waitFor();
  await page.getByTestId("week-list").locator('a[href^="/schedule/new?dia="]').last().click();
  await page.waitForURL(/\/schedule\/new\?dia=/);
  const sunday = new URL(page.url()).searchParams.get("dia");
  if ((await page.inputValue("#day")) !== sunday) throw new Error("the day tapped isn't in the form");
  await page.locator("main header a").first().click();
  await page.waitForURL(new RegExp(`/schedule\\?dia=${sunday}`));
  // The month: letters for who is working, and the chosen day's jobs under it.
  await page.getByTestId("schedule-view").getByRole("link", { name: "Mes" }).click();
  await page.getByTestId("month-grid").waitFor();
  await go("/schedule?vista=mes");
  await page.getByTestId("job-card").filter({ hasText: "Pedro" }).first().waitFor();
  // Hours and Team are one tap away and one tap back.
  const tabs = page.getByTestId("crew-tabs");
  await tabs.getByRole("link", { name: /Horas/ }).click();
  await page.getByTestId("hours-now").waitFor();
  await tabs.getByRole("link", { name: /Equipo/ }).click();
  await page.getByTestId("crew-row").first().waitFor();
  await page.locator('nav.fixed a[href="/schedule"][aria-current="page"]').waitFor();
  await tabs.getByRole("link", { name: /Agenda/ }).click();
  await page.getByTestId("week-list").waitFor();
  await go("/home");
  await page.getByTestId("home-jobs").waitFor();
  await see("Trabajos de hoy");
});

// The back arrow returns to the screen before, wherever that was (lib/trail.ts).
await step("back-arrow-returns-to-previous-screen", async () => {
  const back = () => page.locator("main header a").first().click();
  const at = (p) => page.waitForURL((u) => u.pathname === p, { timeout: 15000 }).catch(() => { throw new Error(`expected ${p}, on ${page.url()}`); });
  const job = `/schedule/${jobId}`;
  // Opened from a link, with nothing before it: the calendar.
  await page.evaluate(() => sessionStorage.clear());
  await go(job);
  await back();
  await at("/schedule");
  // Home, job, customer, and back the same way.
  await go("/home");
  await page.getByTestId("home-jobs").locator(`a[href="${job}"]`).click();
  await at(job);
  const customer = await page.locator('main a[href^="/customers/"]').first().getAttribute("href");
  await page.locator(`main a[href="${customer}"]`).first().click();
  await at(customer);
  await back();
  await at(job);
  // Saving a change, then back: not the form again.
  await page.locator(`main header a[href="${job}/edit"]`).click();
  await at(`${job}/edit`);
  await tap(/^Guardar$/);
  await at(job);
  await back();
  await at("/home");
  // Canceling the form doesn't leave it in the way either.
  await page.getByTestId("home-jobs").locator(`a[href="${job}"]`).click();
  await at(job);
  await page.locator(`main header a[href="${job}/edit"]`).click();
  await at(`${job}/edit`);
  await page.getByRole("link", { name: "Cancelar" }).click();
  await at(job);
  await back();
  await at("/home");
  // The month stays the month.
  await go("/schedule?vista=mes");
  await page.getByTestId("job-card").locator(`xpath=self::*[@href="${job}"]`).click();
  await at(job);
  await back();
  await page.getByTestId("month-grid").waitFor();
  // The phone's own back works together with the arrow.
  await go("/home");
  await page.getByTestId("home-jobs").locator(`a[href="${job}"]`).click();
  await at(job);
  await page.locator(`main a[href="${customer}"]`).first().click();
  await at(customer);
  await page.goBack();
  await at(job);
  await back();
  await at("/home");
});

await step("crew-member-joins-from-invite", async () => {
  const crewCtx = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1, timezoneId: "America/New_York", locale: "es-US" });
  const p = await crewCtx.newPage();
  p.on("pageerror", (e) => problems.push(`crew page error: ${e.message}`));
  await p.goto(inviteLink, { waitUntil: "networkidle" });
  await see("Únete al equipo de Rivera Painting TEST", p);
  await p.getByRole("button", { name: /Entrar para unirme/ }).click();
  await p.waitForURL(/\/login/);
  const crewEmail = `crew-${run}@cuadrix-test.local`;
  await admin("users", { method: "POST", body: { email: crewEmail, email_confirm: true } });
  await p.goto(`${BASE}/auth/callback?token_hash=${await signInToken(crewEmail)}&type=magiclink`, { waitUntil: "networkidle" });
  await p.waitForURL(/\/unirse\//);
  await p.getByRole("button", { name: /Unirme al equipo/ }).click();
  await p.waitForURL(/\/dia/);
  await see("Hola Pedro", p);
  await see("Pintura interior TEST", p);
  await p.getByTestId("job-card").first().click();
  await p.waitForURL(/\/dia\/[0-9a-f-]{36}/);
  await see("Llave debajo del tapete TEST", p);
  // The store list for the job, with no prices.
  await p.getByTestId("crew-shopping").click();
  await p.waitForURL(/\/compras$/);
  await see("Masilla TEST (tubo)", p);
  if ((await p.getByTestId("shopping-list").innerText()).includes("$")) throw new Error("crew sees material prices");
  await p.goBack({ waitUntil: "networkidle" });
  // Time clock (0022): no location permission in the test browser, so it clocks in without one.
  await p.getByTestId("clock-in").click();
  await p.getByTestId("clock-out").waitFor();
  await p.getByRole("button", { name: /Empecé/ }).click();
  await see("Terminé", p);
  // A "before" photo from the crew's phone.
  await p.getByTestId("job-photo-input-before").setInputFiles(await fakePhoto(p, "#92400e", "ANTES"));
  await p.getByTestId("job-photos-before").getByTestId("job-photo").first().waitFor({ timeout: 15000 });
  // Straight from the database with the crew member's own sign-in: only the customer of their job,
  // no business row (prices), no estimates, no plan.
  if (process.env.SUPABASE_PUBLISHABLE_KEY) {
    const parts = (await crewCtx.cookies()).filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const raw = parts.map((c) => c.value).join("");
    const session = JSON.parse(raw.startsWith("base64-") ? Buffer.from(raw.slice(7), "base64url").toString() : decodeURIComponent(raw));
    const rest = async (table) => {
      const r = await fetch(`${SB_URL}/rest/v1/${table}?select=*`, { headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${session.access_token}` } });
      return r.json();
    };
    const customers = await rest("customers");
    if (!Array.isArray(customers) || customers.length !== 1 || customers[0].name !== "Jane Testcustomer") throw new Error(`crew can read customers: ${JSON.stringify(customers).slice(0, 200)}`);
    for (const table of ["businesses", "estimates", "invoices", "subscriptions", "support_tickets", "crew_members"]) {
      const rows = await rest(table);
      const own = table === "crew_members" && rows.length === 1 && rows[0].name === "Pedro Crew TEST";
      if (Array.isArray(rows) && rows.length && !own) throw new Error(`crew can read ${table}`);
    }
  }
  // A receipt from the store, read by Cuadrix (mock AI) and filed on the job (0023).
  await p.getByTestId("crew-add-receipt").click();
  await p.waitForURL(/\/recibo$/);
  await p.getByTestId("receipt-photo").setInputFiles({ name: "receipt.jpg", mimeType: "image/jpeg", buffer: await p.screenshot({ type: "jpeg" }) });
  await see("Cuadrix leyó el recibo", p);
  await p.getByRole("button", { name: /^Guardar$/ }).click();
  await see("Gasto guardado", p);
  await p.goto(`${BASE}/dia`, { waitUntil: "networkidle" });
  await see("Trabajando desde", p);
  // The crew has the Help button too, without the owner's Help page.
  await p.getByTestId("help-button").click();
  await p.locator("dialog[open]").getByTestId("help-talk").waitFor();
  if (await p.locator('dialog[open] a[href="/help"]').count()) throw new Error("crew sent to the owner's Help page");
  await p.keyboard.press("Escape");
  // The crew never reaches the owner's screens: money, estimates, customers.
  for (const path of ["/money", "/estimates", "/customers", "/home", "/team"]) {
    await p.goto(BASE + path, { waitUntil: "networkidle" });
    if (!/\/dia/.test(p.url())) throw new Error(`crew opened ${path}`);
  }
  await p.screenshot({ path: path.join(OUT, `${String(++shotNo).padStart(2, "0")}-crew-mi-dia.png`), fullPage: true });
  await crewCtx.close();
});

await step("owner-sees-crew-started", async () => {
  await go(`/schedule/${jobId}`);
  await see("En curso");
  await page.getByTestId("job-profit").waitFor();
  // The owner sees the crew's "before" photo and adds an "after" one.
  await page.getByTestId("job-photos-before").getByTestId("job-photo").first().waitFor();
  await page.getByTestId("job-photo-input-after").setInputFiles(await fakePhoto(page, "#047857", "DESPUES"));
  await page.getByTestId("job-photos-after").getByTestId("job-photo").first().waitFor({ timeout: 15000 });
  await go("/team");
  await see("Tiene la app");
});

await step("hours-who-is-working-and-clock-out", async () => {
  await go("/hours");
  await page.getByTestId("hours-now").waitFor();
  await see("desde");
  await page.getByTestId("hours-now").getByRole("button", { name: /Marcar salida/ }).click();
  await page.getByTestId("hours-now").getByRole("button", { name: /Marcar entrada/ }).waitFor();
});

await step("hours-add-shift-and-payroll-file", async () => {
  await go("/hours");
  const form = page.getByTestId("add-shift");
  await form.locator('input[name="in"]').fill("07:00");
  await form.locator('input[name="out"]').fill("15:30");
  await form.getByRole("button", { name: /Guardar/ }).click();
  await see("8 h 30 min");
  await see("puesto por ti");
  const res = await page.request.get(`${BASE}/hours/csv`);
  const csv = await res.text();
  if (!res.ok() || !csv.startsWith("Employee,Date,Clock in") || !csv.includes("Pedro Crew TEST TOTAL")) throw new Error(`bad payroll file: ${csv.slice(0, 200)}`);
  // $25/h on the roster: the total row has the pay.
  if (!/Pedro Crew TEST TOTAL,.*,25\.00,/.test(csv)) throw new Error("payroll file has no pay rate");
});

await step("day-rate-worker-pay", async () => {
  await go("/team");
  await page.fill("#crew-name", "Rosa Dia TEST");
  await page.fill("#crew-hourly", "200");
  await page.getByTestId("crew-pay-type").selectOption("daily");
  await page.getByRole("button", { name: "Agregar al equipo" }).click();
  await see("Rosa Dia TEST");
  await see("$200.00/día");
  await see("la ley puede exigir horas extra");
  const [rosa] = await admin("crew_members?select=id,business_id,pay_type,day_cents&name=eq.Rosa%20Dia%20TEST", { rest: true });
  if (rosa.pay_type !== "daily" || rosa.day_cents !== 20000) throw new Error(`day rate not saved: ${JSON.stringify(rosa)}`);
  // Two shifts today, one on the job and one off it: one day of pay, half of it on the job.
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const at = (h) => new Date(Date.parse(`${today}T${h}:00:00-05:00`)).toISOString();
  await admin("time_entries", { method: "POST", rest: true, body: [
    { business_id: rosa.business_id, crew_member_id: rosa.id, job_id: jobId, clock_in: at("07"), clock_out: at("09"), source: "manager" },
    { business_id: rosa.business_id, crew_member_id: rosa.id, job_id: null, clock_in: at("10"), clock_out: at("12"), source: "manager" },
  ] });
  await go("/hours");
  await page.getByTestId("hours-daily").filter({ hasText: "1 día(s) × $200.00 por día" }).waitFor();
  const csv = await (await page.request.get(`${BASE}/hours/csv`)).text();
  if (!/Rosa Dia TEST TOTAL,.*,200\.00,Daily,200\.00,1/.test(csv)) throw new Error(`day rate missing from payroll file: ${csv.split("\n").filter((l) => l.includes("Rosa")).join(" | ")}`);
});

await step("hours-add-shift-on-a-past-day", async () => {
  await go("/hours");
  const past = new Date(Date.now() - 14 * 86400_000).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const form = page.getByTestId("add-shift");
  await form.getByLabel("Día (toca para cambiarlo)").fill(past);
  await form.locator('input[name="in"]').fill("09:00");
  await form.locator('input[name="out"]').fill("11:15");
  await form.getByRole("button", { name: /Guardar/ }).click();
  // The week the shift went to opens by itself, with the shift in view.
  await page.waitForURL(/semana=/);
  const saved = page.getByTestId("hours-shifts").filter({ hasText: "09:00–11:15" });
  await saved.waitFor();
  await page.waitForTimeout(800);
  const box = await saved.boundingBox();
  const bar = await page.locator("header").first().boundingBox();
  if (!box || box.y < bar.y + bar.height || box.y > page.viewportSize().height / 2) throw new Error(`saved shift is not in view: ${JSON.stringify({ box, bar, scroll: await page.evaluate(() => scrollY) })}`);
});

await step("hours-same-time-is-asked-not-saved", async () => {
  await go("/hours");
  const shifts = async () => (await admin("time_entries?select=id", { rest: true })).length;
  const before = await shifts();
  const form = page.getByTestId("add-shift");
  await form.locator("#shift-in").fill("21:25");
  await form.locator("#shift-out").fill("21:25");
  await form.locator("button.btn-secondary.w-full").click();
  await see("La entrada y la salida tienen la misma hora");
  await page.waitForTimeout(500);
  if (await shifts() !== before) throw new Error("a shift with the same time twice was saved");
  // Past midnight still works, and saving goes through once the time is changed.
  await form.locator("#shift-out").fill("01:25");
  await form.locator("button.btn-secondary.w-full").click();
  await page.waitForURL(/semana=/);
  await page.getByTestId("hours-shifts").filter({ hasText: "21:25–01:25 · 4 h" }).waitFor();
});

await step("owner-snaps-receipt-and-sees-job-profit", async () => {
  await go(`/schedule/${jobId}`);
  await page.getByTestId("job-profit").waitFor();
  await see("Home Depot TEST"); // the crew member's receipt
  await page.getByTestId("job-add-receipt").click();
  await page.waitForURL(/\/expenses\/new\?job=/);
  await page.getByTestId("receipt-photo").setInputFiles({ name: "receipt.jpg", mimeType: "image/jpeg", buffer: await page.screenshot({ type: "jpeg" }) });
  await see("Cuadrix leyó el recibo");
  if ((await page.inputValue("#amount")) !== "187.43") throw new Error("receipt total not filled in");
  await page.fill("#vendor", "Sherwin-Williams TEST");
  await tap(/^Guardar$/);
  await page.waitForURL(/\/schedule\/[0-9a-f-]{36}$/);
  await see("Sherwin-Williams TEST");
  await see("Te queda");
});

await step("expenses-page", async () => {
  // A total that isn't a number is refused; the job picked for the expense must stay picked.
  await go("/expenses/new");
  await page.selectOption("#job_id", jobId);
  await page.fill("#amount", "abc");
  await tap(/^Guardar$/);
  await see("Escribe el total.");
  if ((await page.inputValue("#job_id")) !== jobId) throw new Error("the job was cleared after a wrong total");
  await go("/expenses");
  await page.getByTestId("expenses-month").waitFor();
  await see("$374.86");
  if ((await page.getByTestId("expense-row").count()) < 2) throw new Error("receipts missing");
});

await step("finished-job-in-profit-report", async () => {
  await go(`/schedule/${jobId}`);
  await page.getByRole("button", { name: /✅ Terminado/ }).click();
  await see("Terminado");
  await go("/report");
  await page.getByTestId("report-job-profit").waitFor();
  await see("Ganancia por trabajo");
});

await step("bill-the-rest", async () => {
  await go(`/estimates/${estimateId}`);
  await page.locator('[data-testid="next-step"][data-step="done"]').waitFor();
  await tap(/Cobrar el resto/);
  await page.waitForURL(/\/invoices\//);
  await see("depósito");
});

await step("final-invoice-shows-before-after", async () => {
  const invoices = await admin(`invoices?select=public_token,kind&estimate_id=eq.${estimateId}`, { rest: true });
  // The final invoice shows them; the deposit one (asked for before the work) never does.
  const final = invoices.find((r) => r.kind === "balance");
  if (!final) throw new Error("no final invoice");
  await go(`/i/${final.public_token}`);
  await page.getByTestId("listen").click();
  await said(page, "This is the final invoice from");
  await said(page, "is already taken off", 30000);
  await page.getByTestId("listen").click();
  const box = page.getByTestId("invoice-job-photos");
  await box.waitFor();
  await see("Before and after"); // Jane reads English
  if ((await box.locator("img").count()) !== 2) throw new Error("expected the before and after photos");
  const deposit = invoices.find((r) => r.kind === "deposit");
  if (deposit) {
    await go(`/i/${deposit.public_token}`);
    if (await page.getByTestId("invoice-job-photos").count()) throw new Error("photos on the deposit invoice");
  }
});

await step("cobros", async () => {
  await go("/money");
  await see("Cobros");
});

await step("para-hoy-followups", async () => {
  // Make the unpaid balance invoice and the manual estimate look old enough to follow up on.
  const old = new Date(Date.now() - 8 * 24 * 3600 * 1000).toISOString();
  const biz = await admin(`businesses?select=id&name=eq.Rivera%20Painting%20TEST`, { rest: true });
  const ids = biz.map((b) => b.id).join(",");
  await admin(`invoices?business_id=in.(${ids})&status=neq.paid`, { method: "PATCH", rest: true, body: { sent_at: old, created_at: old } });
  await admin(`estimates?business_id=in.(${ids})&status=eq.draft`, { method: "PATCH", rest: true, body: { status: "sent", sent_at: old } });
  await go("/home");
  await see("Para hoy");
  await go("/today");
  await see("Para hoy");
});

await step("para-hoy-listo-on-estimate", async () => {
  await go("/today");
  const row = page.locator("li", { hasText: "Estimado #" }).first();
  await row.waitFor({ timeout: 10000 });
  const number = (await row.innerText()).match(/Estimado #(\d+)/)[1];
  await row.getByRole("button", { name: /Listo/ }).click();
  await page.waitForTimeout(1500);
  await page.reload({ waitUntil: "networkidle" });
  if ((await page.innerText("body")).includes(`Estimado #${number}`)) throw new Error(`Listo did not hide estimate #${number}`);
});

await step("para-hoy-listo-on-unpaid-invoice", async () => {
  await go("/today");
  const row = page.locator("li", { hasText: "Factura sin pagar #" }).first();
  await row.waitFor({ timeout: 10000 });
  const number = (await row.innerText()).match(/Factura sin pagar #(\d+)/)[1];
  await row.getByRole("button", { name: /Listo/ }).click();
  await page.waitForTimeout(1500);
  await page.reload({ waitUntil: "networkidle" });
  if ((await page.innerText("body")).includes(`Factura sin pagar #${number}`)) throw new Error(`Listo did not hide invoice #${number}`);
});

await step("auto-reminders-switch-on-and-preview", async () => {
  // "Listo" above marked them followed up today; make them due again.
  const old = new Date(Date.now() - 8 * 24 * 3600 * 1000).toISOString();
  const biz = await admin(`businesses?select=id&name=eq.Rivera%20Painting%20TEST`, { rest: true });
  const ids = biz.map((b) => b.id).join(",");
  await admin(`invoices?business_id=in.(${ids})&status=eq.open`, { method: "PATCH", rest: true, body: { followup_at: old } });
  await admin(`estimates?business_id=in.(${ids})&status=eq.sent`, { method: "PATCH", rest: true, body: { followup_at: old } });
  const tomorrow = new Date(Date.now() + 24 * 3600 * 1000).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  await admin("jobs", { method: "POST", rest: true, body: { business_id: biz[0].id, customer_id: customerB, title: "Pintar la cerca TEST", day: tomorrow, start_time: "09:00" } });
  await go("/settings");
  await unfold("settings-customers");
  await page.getByTestId("settings-reminders").click();
  await page.waitForURL(/\/settings\/reminders/);
  const form = page.getByTestId("reminder-settings");
  for (const name of ["estimates", "invoices", "appointments"]) await form.locator(`input[name="${name}"]`).check();
  // How to send: WhatsApp, text and email all start on (0052).
  for (const name of ["by_whatsapp", "by_sms", "by_email"]) if (!(await form.locator(`input[name="${name}"]`).isChecked())) throw new Error(`${name} not on by default`);
  await form.getByRole("button", { name: /Guardar/ }).click();
  await see("Los recordatorios salen cada mañana");
  await page.getByTestId("reminder-next").waitFor();
  await see("¿pudo ver el presupuesto");
  await see("vamos mañana a las 9:00");
  // Long links in the preview wrap: the page is never wider than the phone.
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (wide > 1) throw new Error(`page is ${wide}px wider than the phone`);
});

await step("auto-reminders-morning-run-sends-once", async () => {
  const CRON = { headers: { Authorization: `Bearer ${process.env.CRON_SECRET || ""}` } };
  if ((await page.request.get(`${BASE}/api/cron/reminders`)).status() !== 401) throw new Error("runs without the secret");
  // José hasn't written in the last 24 hours, so his go inside the WhatsApp message Meta approved.
  const [chat] = await admin(`conversations?select=id,last_inbound_at&customer_id=eq.${customerB}`, { rest: true });
  const lastWrote = (at) => chat && admin(`conversations?id=eq.${chat.id}`, { method: "PATCH", rest: true, body: { last_inbound_at: at } });
  await lastWrote(null);
  const first = await (await page.request.get(`${BASE}/api/cron/reminders`, CRON)).json();
  if (!first.ok || first.sent < 2) throw new Error(`reminders not sent: ${JSON.stringify(first)}`);
  const second = await (await page.request.get(`${BASE}/api/cron/reminders`, CRON)).json();
  if (second.sent !== 0) throw new Error(`sent twice: ${JSON.stringify(second)}`);
  await lastWrote(chat?.last_inbound_at ?? null);
  if (MOCK_TWILIO) {
    const sent = await (await fetch(`${MOCK_TWILIO}/sent`)).json();
    if (!sent.some((m) => m.To === "whatsapp:+19145550122")) throw new Error("José got no WhatsApp reminder");
    // The approved message already greets and asks for a reply: the reminder inside it doesn't again.
    const inside = sent.filter((m) => m.ContentVariables).map((m) => JSON.parse(m.ContentVariables)["3"] ?? "").find((v) => /pintar la cerca TEST/i.test(v));
    if (!inside || !/\/j\/\w{16}$/.test(inside) || /\b(Hola|Hi) |contésteme|reply here/.test(inside)) throw new Error(`reminder says hello twice or has no reschedule link: ${inside}`);
    // Jane has an email: she also gets one, from the business via Cuadrix, with the link as a button.
    const mail = sent.find((m) => m.email && m.to?.[0] === "jane@example.com" && !/your job/.test(m.subject));
    if (!mail) throw new Error("Jane got no reminder email");
    if (!/via Cuadrix" <no-reply@cuadrix\.app>$/.test(mail.from) || !/cuadrix|localhost|127\.0\.0\.1/.test(mail.html)) throw new Error(`email looks wrong: ${mail.from}`);
  }
  await go("/settings/reminders");
  await see("Enviados");
  await go("/messages");
  await see("José Prueba");
});

await step("review-link-required-then-saved", async () => {
  await go("/settings/reminders");
  const form = page.getByTestId("reminder-settings");
  await form.locator('input[name="reviews"]').check();
  await form.getByRole("button", { name: /Guardar/ }).click();
  await see("primero pega tu enlace de reseñas");
  await page.getByTestId("review-link").fill("http://not-https.example");
  await form.getByRole("button", { name: /Guardar/ }).click();
  await see("Ese enlace no se ve bien");
  await page.getByTestId("review-link").fill("https://g.page/r/rivera-test/review");
  await form.locator('input[name="reviews"]').check();
  await form.getByRole("button", { name: /Guardar/ }).click();
  await see("Los recordatorios salen cada mañana");
  if (await form.locator('input[name="estimates"]').isChecked() !== true) throw new Error("other switches were lost");
});

await step("review-request-morning-after-job", async () => {
  const biz = await admin(`businesses?select=id&name=eq.Rivera%20Painting%20TEST`, { rest: true });
  const yesterday = new Date(Date.now() - 20 * 3600 * 1000);
  await admin("jobs", { method: "POST", rest: true, body: {
    business_id: biz[0].id, customer_id: customerB, title: "Pintar el garaje TEST", status: "done",
    day: yesterday.toLocaleDateString("en-CA", { timeZone: "America/New_York" }), finished_at: yesterday.toISOString(),
  } });
  await go("/settings/reminders");
  await see("reseña en Google");
  await see("https://g.page/r/rivera-test/review");
  const CRON = { headers: { Authorization: `Bearer ${process.env.CRON_SECRET || ""}` } };
  const first = await (await page.request.get(`${BASE}/api/cron/reminders`, CRON)).json();
  if (!first.ok || first.sent !== 1) throw new Error(`review not sent once: ${JSON.stringify(first)}`);
  const second = await (await page.request.get(`${BASE}/api/cron/reminders`, CRON)).json();
  if (second.sent !== 0) throw new Error(`asked twice: ${JSON.stringify(second)}`);
  const log = await admin(`reminder_log?select=ok&kind=eq.review&ref_id=eq.${customerB}`, { rest: true });
  if (log.length !== 1 || !log[0].ok) throw new Error(`review log wrong: ${JSON.stringify(log)}`);
});

await step("review-ask-button-on-finished-job", async () => {
  const biz = await admin(`businesses?select=id&name=eq.Rivera%20Painting%20TEST`, { rest: true });
  const rows = await admin("jobs", { method: "POST", rest: true, body: {
    business_id: biz[0].id, customer_id: customerA, title: "Pintar la puerta TEST", status: "done",
    day: new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" }), finished_at: new Date().toISOString(),
  } });
  await go(`/schedule/${rows[0].id}`);
  await page.getByTestId("job-review-ask").click();
  await page.waitForURL(new RegExp(`/messages/${customerA}`));
  await go(`/schedule/${rows[0].id}`);
  await page.getByTestId("job-review-asked").waitFor();
  const log = await admin(`reminder_log?select=ok&kind=eq.review&ref_id=eq.${customerA}`, { rest: true });
  if (log.length !== 1 || !log[0].ok) throw new Error(`manual review log wrong: ${JSON.stringify(log)}`);
});

await step("papers-add-and-home-warning", async () => {
  await go("/settings");
  await unfold("settings-team");
  await page.getByTestId("settings-papers").click();
  await page.waitForURL(/\/papers$/);
  await page.getByRole("link", { name: /Seguro de responsabilidad general/ }).click();
  await page.waitForURL(/\/papers\/new/);
  if ((await page.inputValue("#name")) !== "Seguro de responsabilidad general") throw new Error("suggestion didn't fill the name");
  const soon = new Date(Date.now() + 20 * 86400_000).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  await page.fill("#number", "GL-TEST-1");
  await page.fill("#expires_on", soon);
  await tap(/^Guardar$/);
  await page.waitForURL(/\/papers\?saved=1/);
  await see("Vence en 20 días");
  await go("/home");
  await page.getByTestId("home-papers").waitFor();
  await see("Papeles por vencer · 1");
});

await step("papers-whatsapp-warning-once-and-reset-on-new-date", async () => {
  const CRON = { headers: { Authorization: `Bearer ${process.env.CRON_SECRET || ""}` } };
  const first = await (await page.request.get(`${BASE}/api/cron/reminders`, CRON)).json();
  if (!first.papers?.ok || first.papers.sent !== 1) throw new Error(`paperwork warning not sent once: ${JSON.stringify(first.papers)}`);
  const second = await (await page.request.get(`${BASE}/api/cron/reminders`, CRON)).json();
  if (second.papers?.sent !== 0) throw new Error(`warned twice: ${JSON.stringify(second.papers)}`);
  if (MOCK_TWILIO) {
    const sent = await (await fetch(`${MOCK_TWILIO}/sent`)).json();
    if (!sent.some((m) => m.To === "whatsapp:+19145550100")) throw new Error("owner got no paperwork WhatsApp");
  }
  // Renewed: a new date clears the old warnings, and Home stops warning.
  const [paper] = await admin("business_papers?select=id&number=eq.GL-TEST-1", { rest: true });
  await go(`/papers/${paper.id}`);
  await page.fill("#expires_on", new Date(Date.now() + 365 * 86400_000).toLocaleDateString("en-CA", { timeZone: "America/New_York" }));
  await tap(/^Guardar$/);
  await page.waitForURL(/\/papers\?saved=1/);
  await see("Al día");
  const log = await admin(`reminder_log?select=id&kind=eq.paperwork&ref_id=eq.${paper.id}`, { rest: true });
  if (log.length) throw new Error("old warnings kept after renewing");
  await go("/home");
  if (await page.getByTestId("home-papers").count()) throw new Error("home still warns after renewing");
});

await step("t1099-totals-w9-and-file", async () => {
  const [pedro] = await admin("crew_members?select=id,business_id&name=eq.Pedro%20Crew%20TEST", { rest: true });
  // 90 hours at $25 = $2,250: over the $2,000 line for 2026.
  const end = Date.now() - 3600_000;
  await admin("time_entries", { method: "POST", rest: true, body: {
    business_id: pedro.business_id, crew_member_id: pedro.id, clock_in: new Date(end - 90 * 3600_000).toISOString(), clock_out: new Date(end).toISOString(), source: "manager",
  } });
  await go("/papers");
  await page.getByTestId("papers-1099").click();
  await page.waitForURL(/\/papers\/1099/);
  const list = page.getByTestId("t1099-list");
  await list.getByText("Pedro Crew TEST").waitFor();
  await see("Necesita 1099");
  await see("Pídele el W-9");
  const card = list.locator("li", { hasText: "Pedro Crew TEST" });
  await card.getByLabel("Tengo su W-9").check();
  await card.getByRole("button", { name: /Guardar/ }).click();
  await page.waitForFunction(() => !document.body.innerText.includes("Pídele el W-9"), null, { timeout: 8000 })
    .catch(() => { throw new Error("W-9 not saved"); });
  const year = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" }).slice(0, 4);
  const res = await page.request.get(`${BASE}/papers/1099/csv?year=${year}`);
  const csv = await res.text();
  if (!res.ok() || !csv.startsWith("Name,Year,Type") || !new RegExp(`Pedro Crew TEST,${year},Contractor,.*,Yes,Yes`).test(csv)) throw new Error(`bad 1099 file: ${csv.slice(0, 300)}`);
});

await step("quickbooks-export-files", async () => {
  await go("/money");
  await page.getByTestId("money-export").click();
  await page.waitForURL(/\/settings\/export/);
  const year = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" }).slice(0, 4);
  const get = async (file) => {
    const href = await page.getByTestId(`qb-${file}`).getAttribute("data-href");
    const res = await page.request.get(BASE + href);
    if (!res.ok() || !/attachment; filename="cuadrix-/.test(res.headers()["content-disposition"] ?? "")) throw new Error(`${file} file not downloadable`);
    return res.text();
  };
  const customers = await get("customers");
  if (!customers.startsWith("Name,Email,Phone") || !customers.includes("Jane Testcustomer")) throw new Error(`customers file: ${customers.slice(0, 200)}`);
  const invoices = await get("invoices");
  if (!invoices.startsWith("Invoice no,Customer,Invoice date") || !/\n\d+,Jane Testcustomer,\d\d\/\d\d\/\d{4},/.test(invoices)) throw new Error(`invoices file: ${invoices.slice(0, 300)}`);
  const payments = await get("payments");
  if (!/Jane Testcustomer,\d+,[\d.]+,Zelle,/.test(payments)) throw new Error(`payments file: ${payments.slice(0, 300)}`);
  const expenses = await get("expenses");
  if (!/,Home Depot TEST,-187\.43,Supplies & Materials,/.test(expenses)) throw new Error(`expenses file: ${expenses.slice(0, 300)}`);
  if (!(await page.getByTestId("qb-invoices").innerText()).includes(year)) throw new Error("year missing");
  const other = await page.request.get(`${BASE}/settings/export/secrets`);
  if (other.status() !== 404) throw new Error("unknown export file not refused");
});

await step("files-open-share-sheet-and-stay-in-app", async () => {
  // On iPhone (home-screen app) a plain file link opened a full-screen preview with no way back.
  // Files now go to the share sheet; the app never leaves its page.
  const stubShare = (mode) => page.evaluate((m) => {
    window.__shared = [];
    let calls = 0;
    navigator.canShare = (d) => Array.isArray(d?.files) && d.files.length > 0;
    navigator.share = async (d) => {
      calls++;
      if (m === "late" && calls === 1) throw new DOMException("no tap", "NotAllowedError");
      window.__shared.push(...d.files.map((f) => ({ name: f.name, size: f.size, type: f.type })));
    };
  }, mode);
  const shared = () => page.evaluate(() => window.__shared);
  await go("/settings/export");
  const year = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" }).slice(0, 4);
  await stubShare("now");
  await page.getByTestId("qb-invoices").click();
  await page.waitForFunction(() => window.__shared?.length === 1, null, { timeout: 8000 }).catch(() => { throw new Error("share sheet not opened"); });
  const [file] = await shared();
  if (file.name !== `cuadrix-invoices-${year}.csv` || !(file.size > 50)) throw new Error(`wrong file shared: ${JSON.stringify(file)}`);
  if (!/\/settings\/export/.test(page.url())) throw new Error(`app left its page: ${page.url()}`);
  // Too slow for Safari's tap rule: one more tap shares the file already fetched.
  await stubShare("late");
  await page.getByTestId("qb-customers").click();
  await page.getByRole("button", { name: /Guardar o compartir el archivo/ }).click();
  await page.waitForFunction(() => window.__shared?.length === 1, null, { timeout: 8000 }).catch(() => { throw new Error("second tap didn't share"); });
  // Same on Horas and the signed agreement PDF.
  await go("/hours");
  await stubShare("now");
  await page.getByTestId("hours-csv").click();
  await page.waitForFunction(() => window.__shared?.[0]?.name?.startsWith("horas-"), null, { timeout: 8000 }).catch(() => { throw new Error("hours file not shared"); });
  // No share sheet (laptop): it downloads in place.
  await go("/settings/export");
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 8000 }), page.getByTestId("qb-expenses").click()]);
  if (download.suggestedFilename() !== `cuadrix-expenses-${year}.csv`) throw new Error(`download name ${download.suggestedFilename()}`);
  if (!/\/settings\/export/.test(page.url())) throw new Error("download navigated away");
});

await step("price-check-warns-before-sending", async () => {
  await go(`/estimates/new?customer=${customerB}`);
  await page.fill("#title", "Precio bajo TEST");
  await page.locator('[id^="d-"]').first().fill("Pintura (galón)");
  await page.locator('input[id^="q-"]').first().fill("4");
  await page.locator('input[id^="p-"]').first().fill("30");
  await tap(/^Guardar$/);
  await page.waitForURL(/\/estimates\/[0-9a-f-]{36}$/);
  await page.getByTestId("price-check").waitFor();
  await see("el precio típico es $50.00 (40% menos)");
  await see("Solo tú lo ves");
  // One tap changes that line and the total; undo puts the old price back.
  const total = () => page.locator("dl", { hasText: "Total" }).first().innerText();
  const totalIs = async (amount) => {
    for (let i = 0; i < 40; i++) { if ((await total()).includes(amount)) return; await page.waitForTimeout(250); }
    throw new Error(`total should be ${amount}: ${await total()}`);
  };
  await page.getByTestId("price-change").click();
  await see("Pintura (galón): ahora $50.00.");
  await totalIs("$200.00");
  await shot("price-check-changed");
  await page.getByTestId("price-undo").click();
  await see("el precio típico es $50.00 (40% menos)");
  await totalIs("$120.00");
  // The customer's page never shows it.
  const href = await page.locator('a[href*="/e/"]').first().getAttribute("href").catch(() => null);
  if (href) {
    await go(new URL(href, BASE).pathname);
    if ((await page.innerText("body")).includes("precio típico")) throw new Error("customer sees the price check");
  }
});

await step("price-check-local-labor-by-zip", async () => {
  // White Plains (NY metro): deck labor's $20 US price becomes $25 locally; $19 is flagged.
  await go(`/estimates/new?customer=${customerB}`);
  await page.fill("#title", "Mano de obra local TEST");
  await page.locator('[id^="d-"]').first().fill("Construcción de deck (por pie²)");
  await page.locator('input[id^="q-"]').first().fill("100");
  await page.locator('input[id^="p-"]').first().fill("19");
  await tap(/^Guardar$/);
  await page.waitForURL(/\/estimates\/[0-9a-f-]{36}$/);
  await page.getByTestId("price-check").waitFor();
  await see("el precio típico en tu zona es $25.00 (24% menos)");
  if (!(await page.getByTestId("price-check-area").innerText()).includes("New York-Newark")) throw new Error("area missing");
  // Already with the customer, with a discount and tax: one tap works the total out again,
  // says to send it again, and leaves the rest of the estimate alone.
  const id = page.url().split("/").pop();
  const row = `estimates?id=eq.${id}`;
  const all = "&select=title,message,notes,valid_until,discount_value,tax_percent,estimate_items(kind,description,description_customer,quantity)";
  await admin(row, { rest: true, method: "PATCH", body: { status: "sent", viewed_at: new Date().toISOString(), discount_kind: "percent", discount_value: 10, tax_percent: 8, notes: "Nota privada TEST" } });
  const before = JSON.stringify(await admin(row + all, { rest: true }));
  await go(`/estimates/${id}`);
  await page.getByTestId("price-change").click();
  await see("Construcción de deck (por pie²): ahora $25.00.");
  await see("Mándalo otra vez para que");
  await see("$2,430.00");
  const [now] = await admin(`${row}&select=status,viewed_at,total_cents`, { rest: true });
  if (now.status !== "sent" || now.viewed_at || Number(now.total_cents) !== 243000) throw new Error(`after the change: ${JSON.stringify(now)}`);
  if (JSON.stringify(await admin(row + all, { rest: true })) !== before) throw new Error("the change touched more than the price");
  // The customer answered while the owner had the page open: the price stays.
  await page.waitForTimeout(500);
  await admin(row, { rest: true, method: "PATCH", body: { status: "accepted" } });
  await page.getByTestId("price-undo").click();
  await see("No se pudo cambiar el precio");
  const [kept] = await admin(`${row}&select=total_cents`, { rest: true });
  if (Number(kept.total_cents) !== 243000) throw new Error("an accepted price changed");
  await admin(row, { rest: true, method: "PATCH", body: { status: "draft" } });
});

await step("customer-history", async () => {
  await go(`/customers/${customerA}`);
  await see("Pintura interior TEST");
  await see("Llamó, quiere empezar en enero");
  await see("Fotos de sus trabajos");
});

await step("tu-negocio-report", async () => {
  await go("/report");
  await see("Tu negocio");
  for (const p of ["last", "year"]) {
    const l = page.locator(`a[href="/report?p=${p}"]`);
    if (await l.count()) { await l.click(); await page.waitForLoadState("networkidle"); }
  }
});

let changeOrderId = "";
await step("change-order-signed-in-person", async () => {
  await go(`/estimates/${estimateId}`);
  await link(/Orden de cambio para firmar/);
  await page.waitForURL(/\/documents\/new/);
  await page.fill("#body", "Pintar también el pasillo TEST, 2 manos");
  await page.fill("#amount", "150");
  await tap(/Crear y enviar para firmar/);
  await page.waitForURL(/\/documents\/[0-9a-f-]{36}$/);
  changeOrderId = page.url().split("/").pop();
  await see("Esperando la firma del cliente");
  // The owner hands the phone to the customer.
  await link(/Firmar aquí, en mi teléfono/);
  await page.waitForURL(/\/s\//);
  await see("+$150.00");
  if (!(await page.getByRole("button", { name: /^✍️ Sign$/ }).isDisabled())) throw new Error("sign should wait for initials");
  await page.evaluate(() => { window.__voiceMs = 30; });
  await page.getByTestId("listen").click();
  await said(page, "sent you a change order to sign");
  await said(page, "The price goes up by 150 dollars");
  await said(page, "Last, tap the green button, Sign");
  await page.getByTestId("name-tap").click();
  if ((await page.inputValue("#initials")) !== "JT") throw new Error("initials not filled in with the name");
  if (!(await page.getByRole("button", { name: /^✍️ Sign$/ }).isDisabled())) throw new Error("the name tap must not be enough to sign");
  await page.getByTestId("initial-0").click();
  await page.getByLabel("I agree to sign electronically").check();
  await tap(/^✍️ Sign$/);
  await see("Thank you!");
  const rows = await admin(`customer_documents?select=status,in_person,signer_initials,body_sha256&id=eq.${changeOrderId}`, { rest: true });
  if (rows[0]?.status !== "signed" || !rows[0].in_person || rows[0].signer_initials !== "JT" || rows[0].body_sha256.length !== 64) throw new Error(`not signed right: ${JSON.stringify(rows[0])}`);
  // The signing record says how the name got there.
  const [signed] = await admin(`customer_document_events?select=detail&event=eq.signed&actor=eq.customer&document_id=eq.${changeOrderId}`, { rest: true });
  if (signed?.detail !== "name filled in with a tap") throw new Error(`signing record: ${signed?.detail}`);
});
await step("home-asks-for-the-owners-signature", async () => {
  // The Estimates list says it too, with the new total, and so does the estimate.
  const [{ total_cents: before }] = await admin(`estimates?select=total_cents&id=eq.${estimateId}`, { rest: true });
  const total = `$${((Number(before) + 15000) / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
  await go("/estimates");
  const row = page.locator(`ul a[href="/estimates/${estimateId}"]`).first();
  const words = await row.innerText();
  if (!words.includes("Orden de cambio +$150.00") || !words.includes("Falta tu firma") || !words.includes(total)) throw new Error(`list misses the change order or ${total}: ${words}`);
  await shot("list-with-change-order", true);
  await go(`/estimates/${estimateId}`);
  const sums = await page.getByTestId("total-with-changes").innerText();
  if (!sums.includes("+$150.00") || !sums.includes(total)) throw new Error(`estimate total: ${sums}`);
  await go("/home");
  await see("Jane Testcustomer firmó. Falta tu firma.");
  await inEnglish(async () => { await see("Jane Testcustomer signed. Your signature is next."); await shot("home-signature-next-english", true); });
  await page.locator(`[data-testid="home-signed"] a[href="/documents/${changeOrderId}"]`).click();
  await page.waitForURL(/\/documents\//);
  await page.getByRole("button", { name: /^Firmar como negocio$/ }).waitFor();
});
await step("change-order-owner-countersigns", async () => {
  await go(`/documents/${changeOrderId}`);
  await see("Tu cliente firmó");
  await page.getByLabel("Acepto firmar de forma electrónica").check();
  await tap(/^Firmar como negocio$/);
  await see("Firmado por los dos");
  const res = await page.request.get(`${BASE}/documents/${changeOrderId}/pdf`);
  const body = await res.body();
  if (res.headers()["content-type"] !== "application/pdf" || body.subarray(0, 4).toString() !== "%PDF") throw new Error(`no PDF (${res.status()})`);
  fs.writeFileSync(path.join(OUT, "change-order-both-signed.pdf"), body);
  await go(`/estimates/${estimateId}`);
  await see("Firmado por los dos");
  await go("/home");
  if (await page.locator(`a[href="/documents/${changeOrderId}"]`).count()) throw new Error("Home still asks for a signature already given");
});
await step("agreement-customer-signs-from-link", async () => {
  await go(`/customers/${customerB}`);
  await link(/Nuevo contrato con este cliente/);
  await page.waitForURL(/\/documents\/new/);
  // Starts from the plain-language template, in the customer's language.
  const template = await page.locator("#body").inputValue();
  if (!template.includes("José Prueba")) throw new Error("template not filled in");
  // Blanks like [total] must be filled before it can go out.
  await tap(/Crear y enviar para firmar/);
  await see("Llena las partes entre [corchetes] antes");
  await page.fill("#body", template.replace(/\[[^\]]*\]/g, "2,400"));
  await tap(/Crear y enviar para firmar/);
  await page.waitForURL(/\/documents\/[0-9a-f-]{36}$/);
  const docId = page.url().split("/").pop();
  const href = await page.getByRole("link", { name: /Firmar aquí/ }).getAttribute("href");
  const token = href.split("/s/")[1].split("?")[0];
  const customer = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1, timezoneId: "America/New_York" });
  const p = await customer.newPage();
  p.on("pageerror", (e) => problems.push(`customer page error: ${e.message}`));
  await fakeVoice(p);
  await p.goto(`${BASE}/s/${token}`, { waitUntil: "networkidle" });
  await see("Acuerdo de servicio", p);
  // Hear all of it, or one part; starting one stops the other.
  await p.getByTestId("listen").click();
  await said(p, "un acuerdo para firmar");
  await p.getByTestId("listen-part").first().click();
  if ((await p.getByTestId("listen").getAttribute("aria-pressed")) !== "false") throw new Error("two voices at once");
  await p.screenshot({ path: path.join(OUT, `${String(++shotNo).padStart(2, "0")}-customer-agreement-listen.png`), fullPage: true });
  await p.fill("#sign_name", "José Prueba");
  const boxes = p.locator('[data-testid^="initial-"]');
  const n = await boxes.count();
  if (n !== 9) throw new Error(`expected 9 initial boxes, got ${n}`);
  for (let i = 0; i < n; i++) await boxes.nth(i).click();
  await p.getByTestId("signature-pad").evaluate((c) => {
    const r = c.getBoundingClientRect();
    const fire = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 3, pointerType: "touch", isPrimary: true, clientX: r.left + x, clientY: r.top + y }));
    fire("pointerdown", 30, 60);
    for (const [x, y] of [[80, 100], [140, 40], [200, 90]]) fire("pointermove", x, y);
    fire("pointerup", 200, 90);
  });
  await p.getByLabel("Acepto firmar de forma electrónica").check();
  // Leaving and coming back keeps everything filled in.
  await p.reload({ waitUntil: "networkidle" });
  await p.waitForTimeout(500);
  if ((await p.locator('[data-testid^="initial-"][aria-pressed="true"]').count()) !== 9) throw new Error("initials lost after reload");
  if ((await p.locator("#sign_name").inputValue()) !== "José Prueba") throw new Error("name lost after reload");
  await p.getByRole("button", { name: "Borrar" }).waitFor();
  await p.getByRole("button", { name: /^✍️ Firmar$/ }).click();
  await see("¡Gracias!", p);
  await p.reload({ waitUntil: "networkidle" });
  const res = await p.request.get(`${BASE}/s/${token}/pdf`);
  const body = await res.body();
  if (res.headers()["content-type"] !== "application/pdf" || body.subarray(0, 4).toString() !== "%PDF") throw new Error(`customer can't download PDF (${res.status()})`);
  fs.writeFileSync(path.join(OUT, "agreement-customer-signed.pdf"), body);
  await p.screenshot({ path: path.join(OUT, `${String(++shotNo).padStart(2, "0")}-customer-signed-agreement.png`), fullPage: true });
  await customer.close();
  const rows = await admin(`customer_documents?select=status,in_person,initialed,signature_png&id=eq.${docId}`, { rest: true });
  if (rows[0]?.status !== "signed" || rows[0].in_person || rows[0].initialed.length !== 9 || !rows[0].signature_png) throw new Error(`not signed right: ${JSON.stringify(rows[0]).slice(0, 200)}`);
  if (MOCK_TWILIO) {
    const mail = (await ownerAlerts()).at(-1);
    if (!mail?.subject.includes("Falta tu firma") || !mail.text.includes(`/documents/${docId}?link=1`)) throw new Error(`alert email: ${JSON.stringify(mail)}`);
  }
});

await step("import-customers-from-jobber-file", async () => {
  await go("/customers");
  await page.getByTestId("import-link").first().click();
  await page.waitForURL(/\/import/);
  // A Jobber-style export: Jane is already here (same phone), so she must not be added twice.
  const csv = [
    "First Name,Last Name,Company Name,Mobile Phone,E-mail,Service Street 1,Service City,Service State,Service Zip code,Lead Source",
    "Jane,Testcustomer,,914-555-0111,jane@example.com,12 Main Street,White Plains,NY,10601,Referral",
    "Pedro,Importado,Casa Verde LLC,(914) 555-0133,pedro@example.com,7 Oak Ave,Rye,NY,10580,Facebook",
    "Ana,Importada,,914.555.0144,,3 Elm St,Harrison,NY,10528,",
  ].join("\n");
  await page.getByTestId("import-file").setInputFiles({ name: "jobber_clients.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await see("de Jobber");
  await see("Pedro Importado");
  await see("ganas 2 meses gratis");
  await shot("import-preview");
  await page.getByTestId("import-go").click();
  await page.getByTestId("import-done").waitFor();
  await see("2 agregados");
  await see("1 ya estaban");
  // Switching from another app earns 2 free months on the first plan.
  await page.getByTestId("import-offer").waitFor();
  await link(/Ver mis clientes/);
  await page.waitForURL(/\/customers$/);
  await see("Pedro Importado");
  await see("Ana Importada");
  if ((await page.getByText("Jane Testcustomer", { exact: true }).count()) > 1) throw new Error("Jane was imported twice");
});

await step("import-prices-from-excel-style-file", async () => {
  await go("/import?que=precios");
  const csv = "Name,Description,Unit Price,Unit\nPintura premium TEST,,\"$65.00\",galón\nMano de obra TEST,por hora,45,hora\n";
  await page.getByTestId("import-file").setInputFiles({ name: "products.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await see("Pintura premium TEST");
  await page.selectOption("#import-pack", "fencing");
  await page.getByTestId("import-go").click();
  await page.getByTestId("import-done").waitFor();
  await see("2 agregados");
  await go("/settings/prices");
  if ((await page.locator('#pack-fencing input[value="Pintura premium TEST"]').count()) !== 1) throw new Error("imported price not on the prices screen");
});

await step("switch-page-public", async () => {
  await go("/cambiate?de=jobber");
  await see("¿Usas Jobber?");
  await page.getByTestId("switch-offer").waitFor();
  await see("Cómo sacar tus datos");
  await shot("switch-page-es");
  await go("/switch");
  await see("Switch to Cuadrix");
});

await step("booking-page-public", async () => {
  // Opened from social posts by people with no account, so check it signed out.
  const stranger = await browser.newContext({ ...devices["iPhone 13"] });
  const p = await stranger.newPage();
  await p.goto(`${BASE}/cita`, { waitUntil: "networkidle" });
  await see("Agenda 15 minutos", p);
  // Google Calendar once brand.bookingUrl is set, WhatsApp until then.
  const href = await p.getByTestId("booking-main").getAttribute("href");
  if (!/^https:\/\/(wa\.me|calendar\.app\.google|calendar\.google\.com)\//.test(href ?? "")) throw new Error(`booking button goes to ${href}`);
  await p.goto(`${BASE}/book`, { waitUntil: "networkidle" });
  await see("Book 15 minutes", p);
  await stranger.close();
});

await step("estimates-list", async () => { await go("/estimates"); await see("Pintura interior TEST"); });
await step("settings", async () => { 
  await go("/settings");
  // Four rows, all closed: everything fits on one phone screen.
  for (const id of ["business", "customers", "team", "account"]) if (await page.getByTestId(`settings-${id}`).evaluate((d) => d.open)) throw new Error(`${id} starts open`);
  const height = await page.evaluate(() => document.querySelector("main").getBoundingClientRect().height);
  if (height > 700) throw new Error(`settings is ${height}px tall`);
  // Saving keeps the owner in the part they were in, and so does the back arrow.
  await unfold("settings-business");
  await page.getByTestId("settings-business").getByRole("button", { name: "Guardar" }).first().click();
  await page.waitForURL(/saved=business/);
  await see("✓ Guardar");
  await go("/settings/export");
  await page.getByRole("link", { name: "Atrás" }).first().click();
  await page.waitForURL(/open=team/);
  await page.getByTestId("settings-papers").waitFor();
});

// ---------- Laptop (office work): side menu, tables, two-pane inbox ----------
const LAPTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, timezoneId: "America/New_York", locale: "es-US" };
/** True when the element is on screen (not display:none). */
const shown = async (testId, on = page) => on.getByTestId(testId).first().isVisible();
/** Waits up to 10 seconds for it to show (screens stream in after loading.tsx). */
const appears = async (testId) => page.getByTestId(testId).first().waitFor({ state: "visible", timeout: 10000 }).then(() => true, () => false);
{
  const phone = page;
  await step("phone-has-no-laptop-menu", async () => {
    await go("/home");
    if (await shown("side-nav")) throw new Error("the laptop side menu shows on a phone");
    if (!(await page.getByRole("link", { name: /Clientes/ }).last().isVisible())) throw new Error("bottom tabs missing on the phone");
  });
  const laptopCtx = await browser.newContext(LAPTOP);
  page = await laptopCtx.newPage();
  watch(page);
  await step("laptop-sign-in-side-menu", async () => {
    await go(`/auth/callback?token_hash=${await signInToken(EMAIL)}&type=magiclink`);
    if (!/\/home/.test(page.url())) throw new Error(`laptop ended on ${page.url()}`);
    if (!(await appears("side-nav"))) throw new Error("no side menu on a laptop");
    const menu = await page.getByTestId("side-nav").boundingBox();
    if (!menu || menu.x > 1 || menu.width > 260) throw new Error("side menu is not down the left side");
    // The phone's bottom tabs and green top bar are hidden.
    if (await page.locator("nav.fixed").first().isVisible()) throw new Error("bottom tabs show on a laptop");
  });
  await step("laptop-home-calendar-and-report", async () => {
    if (!(await appears("home-calendar"))) throw new Error("no calendar space on Home");
    if (!(await appears("home-report"))) throw new Error("no Tu negocio numbers on Home");
    await see("Tu negocio este mes");
  });
  await step("laptop-language-switch-under-name", async () => {
    const menu = page.getByTestId("side-nav");
    const en = menu.getByRole("button", { name: "EN" });
    const [name, sw, home] = await Promise.all([
      menu.locator('a[href="/home"]').first().boundingBox(), en.boundingBox(), menu.locator("nav").boundingBox(),
    ]);
    if (!name || !sw || !home || sw.y < name.y + name.height || sw.y + sw.height > home.y) throw new Error("ES/EN is not between the business name and the menu");
    await en.click();
    await menu.getByRole("link", { name: "Estimates", exact: true }).waitFor();
  });
  await step("laptop-help-under-home", async () => {
    const items = await page.getByTestId("side-nav").locator("nav li").allInnerTexts();
    if (!/Home/.test(items[0]) || !/Help/.test(items[1])) throw new Error(`Help is not right under Home: ${items.slice(0, 3)}`);
    await page.getByTestId("help-button-side").click();
    await page.locator("dialog[open]").getByTestId("help-talk").waitFor();
    await shot("laptop-help-sheet");
    await page.keyboard.press("Escape");
  });
  await step("laptop-language-switch-back", async () => {
    const menu = page.getByTestId("side-nav");
    await menu.getByRole("button", { name: "ES" }).click();
    await menu.getByRole("link", { name: "Estimados", exact: true }).waitFor();
  });
  await step("laptop-estimates-table", async () => {
    await page.getByTestId("side-nav").getByRole("link", { name: "Estimados" }).click();
    await page.waitForURL(/\/estimates$/);
    if (!(await appears("estimate-table"))) throw new Error("no estimates table");
    const table = page.getByTestId("estimate-table");
    await see("Pintura interior TEST");
    const search = table.getByRole("searchbox");
    await search.fill("zzz-nothing");
    await see("Nada coincide");
    await search.fill("Jane");
    await see("Jane Testcustomer");
    await table.getByRole("button", { name: "Aceptado" }).click();
    if ((await table.locator("tbody tr").count()) < 1) throw new Error("accepted filter hides the accepted estimate");
    await table.getByRole("button", { name: /^Total/ }).click();
    if ((await table.locator('th[aria-sort="ascending"]').count()) !== 1) throw new Error("sorting by Total did nothing");
    await table.locator("tbody tr").first().click();
    await page.waitForURL(/\/estimates\/[0-9a-f-]{36}$/);
  });
  await step("laptop-invoices-table", async () => {
    await go("/money");
    if (!(await appears("invoice-table"))) throw new Error("no invoices table");
    const table = page.getByTestId("invoice-table");
    await table.getByRole("button", { name: "Pagada" }).click();
    await see("Depósito");
    await see("Suma de la lista");
  });
  await step("laptop-customers-table", async () => {
    await go("/customers");
    if (!(await appears("customer-table"))) throw new Error("no customers table");
    const table = page.getByTestId("customer-table");
    await table.getByRole("searchbox").fill("José");
    if ((await table.locator("tbody tr").count()) !== 1) throw new Error("customer search should leave just José");
    await see("Facebook");
  });
  await step("laptop-messages-two-panes", async () => {
    await go("/messages");
    if (!(await appears("inbox-pane"))) throw new Error("no inbox pane on a laptop");
    await see("Elige una conversación");
    const chat = page.getByTestId("inbox-pane").locator('a[href^="/messages/"]:not([href="/messages/new"])').first();
    if (await chat.count()) {
      await chat.click();
      await page.waitForURL(/\/messages\/[0-9a-f-]{36}$/);
      // The inbox stays beside the open conversation.
      if (!(await appears("inbox-pane"))) throw new Error("inbox pane gone after opening a chat");
    }
  });
  await step("laptop-report", async () => {
    await page.getByTestId("side-nav").getByRole("link", { name: "Tu negocio" }).click();
    await page.waitForURL(/\/report/);
    await see("Cobrado");
  });
  await laptopCtx.close();
  page = phone;
}

// ---------- Codes by text / WhatsApp (local mode only: fixed test numbers, nothing is sent) ----------
const PHONE_LOGIN = process.env.PHONE_LOGIN === "1";
const TEST_CODE = "123456";
/** Type a cell number on the sign-in page, ask for the code, type the fixed test code. */
async function signInByPhone(way, number) {
  await go("/login");
  await page.getByRole("button", { name: way, exact: true }).click();
  await page.getByLabel(/celular/i).fill(number);
  await tap(/Enviar código/);
  await page.getByLabel("Código").fill(TEST_CODE);
  await tap(/^Entrar$/);
}
if (PHONE_LOGIN) {
  await step("settings-email-owner-adds-cell-number", async () => {
    await go("/settings");
    await unfold("settings-account");
    await see("Cómo entras");
    await tap(/Agregar celular/);
    await page.getByLabel("Celular nuevo").fill("(914) 555-0142");
    await tap(/Enviar código/);
    await see("Escribe el código que enviamos a");
    await page.getByLabel("Código").fill(TEST_CODE);
    await tap(/Confirmar/);
    await see("Ya puedes entrar con tu celular");
    await see("(914) 555-0142");
  });
}
await step("settings-prices", async () => { await go("/settings/prices"); });
await step("plan", async () => { await go("/plan"); await see("Te cambiaste de Jobber"); });
await step("help", async () => { await go("/help"); await see("Ayuda"); });

// ---------- The Help button ----------
const sheet = () => page.locator("dialog[open]");
await step("help-button-from-home", async () => {
  await go("/home");
  await page.getByTestId("help-button").click();
  await see("¿En qué te ayudamos?");
  await see("Di lo que necesitas");
  await see("Pide que te llamen");
  // No open phone line: at most the number where Lupe takes a message (brand.messagePhoneOn), never Michael's cell.
  const messagePhoneOn = /messagePhoneOn: true/.test(fs.readFileSync(new URL("../src/config/brand.ts", import.meta.url), "utf8"));
  const lines = await sheet().locator('a[href^="tel:"], a[href*="wa.me"]').evaluateAll((all) => all.map((a) => a.getAttribute("href")));
  if (lines.join() !== (messagePhoneOn ? "tel:+19146476987" : "")) throw new Error(`Help shows these phone lines: ${lines}`);
  if (!(await sheet().locator('img[src="/lupe.svg"]').evaluate((i) => i.naturalWidth > 0))) throw new Error("Lupe's face didn't load");
  await shot("help-sheet-open");
  await sheet().getByRole("button", { name: /Cancelar/ }).click();
  if (await sheet().count()) throw new Error("help sheet did not close");
});
await step("help-by-questions-with-screenshot", async () => {
  await go(`/customers/${customerA}`);
  await page.getByTestId("help-button").click();
  await sheet().getByTestId("help-form").click();
  await sheet().getByTestId("help-kind-problem").click();
  await sheet().getByTestId("problem-shot").waitFor({ timeout: 20000 });
  await see("Esta foto de tu pantalla va con tu mensaje");
  // Nothing written yet: it asks for words instead of sending only a picture.
  await sheet().getByTestId("problem-send").click();
  await see("Di o escribe lo que necesitas");
  await sheet().getByTestId("help-answer-first").fill("PRUEBA: cambiar el precio");
  await sheet().getByTestId("help-answer-second").fill("el total no cambió después de editar el precio");
  await shot("report-form-filled");
  await sheet().getByTestId("problem-send").click();
  await sheet().getByTestId("problem-sent").waitFor({ timeout: 15000 });
  // The summary is written just after they see "sent".
  let r;
  for (const until = Date.now() + 15000; Date.now() < until; await page.waitForTimeout(300)) {
    r = (await admin(`problem_reports?select=page_path,screenshot_path,device,note,status,summary,kind&note=like.*PRUEBA*&order=created_at.desc&limit=1`, { rest: true }))[0];
    if (r?.summary) break;
  }
  if (!r || r.page_path !== `/customers/${customerA}` || !r.screenshot_path || !r.device || r.status !== "new" || r.kind !== "problem" || !r.summary.startsWith("[EN SUMMARY]") || !r.note.includes("¿Qué querías hacer?\nPRUEBA")) throw new Error(`request not saved right: ${JSON.stringify(r)}`);
  if (MOCK_TWILIO) {
    let mail;
    for (const until = Date.now() + 10000; Date.now() < until && !mail; await page.waitForTimeout(300)) {
      mail = (await (await fetch(`${MOCK_TWILIO}/sent`)).json()).find((m) => m.email && m.to?.[0] === "mames@cuadrix.app" && m.text.includes("el total no cambió"));
    }
    if (!mail) throw new Error("no email copy of the request");
    for (const part of ["[EN SUMMARY]", `/customers/${customerA}`, "/founder/problems", "sign-in needed"]) if (!mail.text.includes(part)) throw new Error(`email misses "${part}": ${mail.text}`);
    if (mail.attachments || /<img/.test(mail.html)) throw new Error("the picture left in the email");
  }
});
await step("help-by-talking", async () => {
  await go("/estimates");
  await page.getByTestId("help-button").click();
  await sheet().getByTestId("help-talk").click();
  // It listens right away: no second tap.
  await sheet().getByTestId("help-stop").waitFor();
  await page.waitForTimeout(700);
  await shot("help-listening");
  await sheet().getByTestId("help-stop").click();
  const said = sheet().getByTestId("help-said");
  await said.waitFor({ timeout: 15000 });
  if (!(await said.inputValue()).trim()) throw new Error("nothing was written down");
  await sheet().getByTestId("problem-shot").waitFor({ timeout: 20000 });
  await sheet().getByRole("checkbox").uncheck();
  await see("La foto no se va a mandar");
  await shot("help-talked");
  await sheet().getByTestId("problem-send").click();
  await sheet().getByTestId("problem-sent").waitFor({ timeout: 15000 });
  const [r] = await admin(`problem_reports?select=page_path,screenshot_path,note&order=created_at.desc&limit=1`, { rest: true });
  if (r?.page_path !== "/estimates" || r.screenshot_path || !r.note) throw new Error(`spoken request not saved right: ${JSON.stringify(r)}`);
});
// ---------- Lupe, the automatic helper ----------
const sentBy = async (find, ms = 10000) => {
  for (const until = Date.now() + ms; Date.now() < until; await page.waitForTimeout(300)) {
    const hit = (await (await fetch(`${MOCK_TWILIO}/sent`)).json()).find(find);
    if (hit) return hit;
  }
};
const askLupe = async (question, first = true) => {
  if (first) {
    await page.getByTestId("help-button").click();
    await sheet().getByTestId("help-form").click();
    await sheet().getByTestId("help-kind-question").click();
  }
  await sheet().getByTestId("help-answer-first").fill(question);
  await sheet().getByTestId("problem-send").click();
};
await step("lupe-answers-out-loud-and-remembers", async () => {
  await go("/estimates");
  await page.getByTestId("help-button").click();
  await see("No es una persona");
  await shot("lupe-intro");
  await page.keyboard.press("Escape");
  const before = (await admin(`problem_reports?select=id`, { rest: true })).length;
  await askLupe("¿Dónde puedo subir mis precios?");
  await see("Toca Ajustes y luego Precios TEST", page, 15000);
  await said(page, /javier-es: Paso 1: Toca Ajustes y luego Precios TEST/); // Lupe's own voice, a man's
  await shot("lupe-answer");
  // A follow-up only makes sense with the first question.
  await sheet().getByTestId("lupe-again").click();
  await askLupe("¿Y eso cambia los que ya mandé?", false);
  await see("Solo los presupuestos nuevos TEST", page, 15000);
  await sheet().getByTestId("lupe-solved").click();
  await sheet().getByTestId("lupe-glad").waitFor();
  await page.locator("dialog[open]").waitFor({ state: "detached", timeout: 5000 });
  let rows = [];
  for (const until = Date.now() + 10000; Date.now() < until; await page.waitForTimeout(300)) {
    rows = await admin(`help_answers?select=status,answer_en,page_path&order=created_at.desc&limit=2`, { rest: true });
    if (rows.every((r) => r.status === "solved" && r.answer_en.startsWith("[EN]"))) break;
  }
  if (rows.length !== 2 || rows.some((r) => r.status !== "solved" || !r.answer_en.startsWith("[EN]") || r.page_path !== "/estimates")) throw new Error(`answers not kept right: ${JSON.stringify(rows)}`);
  if ((await admin(`problem_reports?select=id`, { rest: true })).length !== before) throw new Error("a solved question was still sent to a person");
});
await step("lupe-opens-the-right-screen", async () => {
  await go("/estimates");
  await askLupe("¿Dónde puedo subir mis precios?");
  await sheet().getByTestId("lupe-go").click({ timeout: 15000 });
  await page.waitForURL("**/settings/prices");
  if (await sheet().count()) throw new Error("the help sheet stayed open");
});
await step("lupe-passes-on-what-a-person-must-see", async () => {
  await go("/estimates");
  // A refund never gets an automatic answer.
  await askLupe("Quiero un reembolso TEST, llámame al 914-555-0123");
  await sheet().getByTestId("problem-sent").waitFor({ timeout: 15000 });
  await see("Esto lo tiene que ver una persona");
  await shot("lupe-passed-on");
  await page.keyboard.press("Escape");
  // A made-up discount never reaches the owner either.
  await askLupe("¿Me dan un descuento TEST?");
  await sheet().getByTestId("problem-sent").waitFor({ timeout: 15000 });
  if ((await page.innerText("body")).includes("35%")) throw new Error("Lupe promised a discount");
  await page.keyboard.press("Escape");
  if (MOCK_TWILIO) {
    const line = await sentBy((m) => m.line && m.text.includes("reembolso TEST") && !m.text.includes("Phone message"));
    if (!line) throw new Error("Claude wasn't told");
    if (line.auth !== "Bearer test-line" || !line.version) throw new Error("the line has no key or version");
    if (line.text.includes("0123") || !line.text.includes("Why a person is needed: billing") || !line.text.includes("Screen: /estimates")) throw new Error(`line says the wrong things: ${line.text}`);
  }
});
await step("lupe-hands-over-when-asked", async () => {
  await go("/estimates");
  await askLupe("Otra vez, ¿dónde puedo subir mis precios?");
  await sheet().getByTestId("lupe-person").click({ timeout: 15000 });
  // A call back: a wrong number is caught, and a time of day can be picked.
  await sheet().getByTestId("callback-phone").fill("555-01");
  await sheet().getByTestId("callback-send").click();
  await see("Debe tener 10 dígitos");
  await sheet().getByTestId("callback-phone").fill("914 555 0142");
  await sheet().getByTestId("callback-morning").click();
  await shot("lupe-callback");
  await sheet().getByTestId("callback-send").click();
  await see("te llamará al (914) 555-0142", page, 15000);
  let r;
  for (const until = Date.now() + 10000; Date.now() < until; await page.waitForTimeout(300)) {
    [r] = await admin(`problem_reports?select=note,helper_talk,callback_phone,callback_time&order=created_at.desc&limit=1`, { rest: true });
    if (r?.helper_talk) break;
  }
  if (!r?.note.includes("Otra vez") || !r.helper_talk.includes("Lupe: 1. Toca Ajustes") || r.note.split("Otra vez").length !== 2 || r.callback_phone !== "+19145550142" || r.callback_time !== "morning") throw new Error(`the person can't see what Lupe said: ${JSON.stringify(r)}`);
  if (MOCK_TWILIO && !(await sentBy((m) => m.email && m.text.includes("What Lupe told them first") && m.text.includes("(914) 555-0142, in the morning")))) throw new Error("the email misses Lupe's answer or the number to call");
});
await step("lupe-asks-back-about-a-problem", async () => {
  await go("/estimates");
  await askLupe("no sirve el botón");
  await see("¿Qué botón tocaste TEST?", page, 15000);
  await shot("lupe-asks-back");
  await sheet().getByTestId("lupe-reply").click();
  await askLupe("El de guardar TEST", false);
  await sheet().getByTestId("problem-sent").waitFor({ timeout: 15000 });
  await see("algo no está funcionando bien");
  // A call back can still be asked for once it's sent.
  await sheet().getByTestId("callback-offer").click();
  await sheet().getByTestId("callback-phone").fill("(914) 555-0143");
  await sheet().getByTestId("callback-send").click();
  await see("te llamará al (914) 555-0143", page, 15000);
  const [r] = await admin(`problem_reports?select=note,callback_phone,callback_time&order=created_at.desc&limit=1`, { rest: true });
  if (r.callback_phone !== "+19145550143" || r.callback_time !== "any" || !r.note.includes("¿Qué botón tocaste TEST?\nEl de guardar TEST")) throw new Error(`problem not saved right: ${JSON.stringify(r)}`);
  if (MOCK_TWILIO && !(await sentBy((m) => m.email && m.subject.includes("call back") && m.text.includes("555-0143")))) throw new Error("no email about the call back");
  await page.keyboard.press("Escape");
  // Closing the sheet instead of answering still sends the problem.
  await askLupe("no sirve el botón, segunda vez");
  await see("¿Qué botón tocaste TEST?", page, 15000);
  await page.keyboard.press("Escape");
  let last;
  for (const until = Date.now() + 10000; Date.now() < until; await page.waitForTimeout(300)) {
    [last] = await admin(`problem_reports?select=note&order=created_at.desc&limit=1`, { rest: true });
    if (last.note.includes("segunda vez")) break;
  }
  if (!last.note.includes("segunda vez")) throw new Error("a problem was lost when the sheet was closed");
});
await step("ask-for-a-call-back", async () => {
  await go("/estimates");
  await page.getByTestId("help-button").click();
  await sheet().getByTestId("help-call").click();
  await sheet().getByTestId("help-stop").waitFor();
  await page.waitForTimeout(700);
  await sheet().getByTestId("help-stop").click();
  await sheet().getByTestId("help-said").waitFor({ timeout: 15000 });
  await sheet().getByTestId("help-said").fill("Quiero hablar de mi cuenta TEST");
  await sheet().getByTestId("callback-phone").fill("9145550144");
  await sheet().getByTestId("callback-evening").click();
  await sheet().getByTestId("problem-shot").waitFor({ timeout: 20000 });
  await shot("call-back-form");
  await sheet().getByTestId("problem-send").click();
  await see("te llamará al (914) 555-0144", page, 15000);
});
await step("help-lists-my-problem", async () => {
  await go("/help");
  await see("Lo que nos pediste");
  await page.getByTestId("help-page-open").waitFor();
  await see("el total no cambió");
  await see("Recibido");
});

// ---------- Referrals ----------
let referralCode = "", betoBusinessId = "";
await step("refer-a-friend-form", async () => {
  // The home screen card opens the form (Michael couldn't find it in Ajustes).
  await go("/home");
  await page.getByTestId("home-refer").click();
  await page.waitForURL(/\/referrals/);
  await see("1 amigo = 3 meses de crédito");
  await see("3 meses son $117 menos en tu cuenta");
  for (const [name, phone] of [["Ana Amiga TEST", "(914) 555-0177"], ["Beto Link TEST", "(914) 555-0188"]]) {
    await page.fill('input[name="friend_name"]', name);
    await page.fill('input[name="friend_phone"]', phone);
    await tap(/Enviar a Cuadrix/);
    await see("Vamos a contactar a tu amigo pronto");
  }
  await see("Ana Amiga TEST");
  await see("Beto Link TEST");
  const shared = (await page.getByTestId("referral-link").innerText()).trim();
  if (!/\/r\/[A-Z2-9]{8}$/.test(shared)) throw new Error(`share link looks wrong: ${shared}`);
  referralCode = shared.split("/r/")[1];
});
await step("refer-same-friend-twice-saves-one", async () => {
  // Sent but not counting yet shows as pending, so it doesn't look lost.
  await page.getByTestId("referral-pending").waitFor();
  await see("2 amigos en camino");
  // Michael's report: one friend showed up twice. Sending again, or a double tap, keeps one.
  await page.fill('input[name="friend_name"]', "Ana Amiga TEST");
  await page.fill('input[name="friend_phone"]', "914-555-0177");
  await tap(/Enviar a Cuadrix/);
  await see("Ya nos enviaste a este amigo");
  await page.fill('input[name="friend_name"]', "Carla Doble TEST");
  await page.fill('input[name="friend_phone"]', "(914) 555-0199");
  await page.getByTestId("refer-send").dblclick();
  await see("Carla Doble TEST");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
  for (const [name, n] of [["Ana%20Amiga%20TEST", 1], ["Carla%20Doble%20TEST", 1]]) {
    const rows = await admin(`referrals?select=id&friend_name=eq.${name}`, { rest: true });
    if (rows.length !== n) throw new Error(`${decodeURIComponent(name)} saved ${rows.length} times`);
  }
  await see("3 amigos en camino");
});
await step("refer-a-friend-needs-a-phone-or-email", async () => {
  await page.fill('input[name="friend_name"]', "Sin Contacto TEST");
  await tap(/Enviar a Cuadrix/);
  await see("Escribe el nombre y un celular o correo");
});
await step("referred-friend-signs-up-and-is-linked", async () => {
  const friendCtx = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1, timezoneId: "America/New_York", locale: "es-US" });
  const phone = page;
  page = await friendCtx.newPage();
  watch(page);
  try {
    // Opens the owner's share link first, then signs up with the phone the owner typed.
    await go(`/r/${referralCode}`);
    await page.waitForURL(/\/login/);
    const email = `friend-${run}@cuadrix-test.local`;
    await admin("users", { method: "POST", body: { email, email_confirm: true } });
    await go(`/auth/callback?token_hash=${await signInToken(email)}&type=magiclink`);
    await page.waitForURL(/onboarding/);
    await page.fill("#name", "Ana Cleaning TEST");
    await page.fill("#owner_name", "Ana");
    await page.fill("#phone", "914-555-0177");
    await pickTrade("cleaning");
    await tap(/Guardar y seguir/);
    await page.waitForURL(/\/home/);
    const rows = await admin(`referrals?select=status,referred_business_id,source&friend_name=eq.Ana%20Amiga%20TEST`, { rest: true });
    if (rows.length !== 1 || rows[0].status !== "joined" || !rows[0].referred_business_id) throw new Error(`friend not linked: ${JSON.stringify(rows)}`);
    await go("/plan");
    await see("Te invitó un amigo: tu primer mes es gratis");
  } finally {
    await friendCtx.close();
    page = phone;
  }
});
await step("owner-sees-friend-joined", async () => {
  await go("/referrals");
  await see("Ya se registró. Cuenta después de pagar 3 meses");
  // Beto signs up under another name and phone, picks Empresa and pays 3 months (Stripe's part is faked here).
  const [biz] = await admin("businesses", { method: "POST", rest: true, body: { name: "Beto Builders TEST", phone: "(212) 555-0101" } });
  betoBusinessId = biz.id;
  await admin("subscriptions", { method: "POST", rest: true, body: { business_id: betoBusinessId, plan: "empresa", status: "active", price_cents: 19900 } });
  for (const n of [1, 2, 3]) {
    await admin("billing_payments", { method: "POST", rest: true, body: { stripe_invoice_id: `in_test_${run}_${n}`, business_id: betoBusinessId, plan: "empresa", amount_cents: 19900, paid_at: new Date().toISOString() } });
  }
});
await step("privacy", async () => { await go("/privacy"); });
await step("pilot-agreement-card-on-home", async () => {
  await go("/home");
  await see("Firma tu acuerdo de prueba");
});
await step("pilot-agreement-sign-on-phone", async () => {
  await link(/Firma tu acuerdo de prueba/);
  await page.waitForURL(/\/agreement/);
  await see("Acuerdo de Prueba Piloto de Cuadrix");
  if ((await page.locator("#sign_name").inputValue()) !== "Miguel Prueba") throw new Error("owner's name not filled in");
  if ((await page.locator("#initials").inputValue()) !== "MP") throw new Error("initials not suggested");
  // Can't sign until every part that needs initials has them.
  if (!(await page.getByRole("button", { name: /Firmar acuerdo/ }).isDisabled())) throw new Error("sign button should wait for initials");
  for (const n of [3, 8, 9]) await page.getByTestId(`initial-${n}`).click();
  // Draw a signature with a finger (touch pointer events, like a phone).
  await page.getByTestId("signature-pad").evaluate((c) => {
    const r = c.getBoundingClientRect();
    const fire = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: r.left + x, clientY: r.top + y }));
    fire("pointerdown", 20, 80);
    for (const [x, y] of [[60, 30], [110, 90], [160, 40], [220, 100], [280, 50]]) fire("pointermove", x, y);
    fire("pointerup", 280, 50);
  });
  await page.getByRole("button", { name: "Borrar" }).waitFor();
  await page.getByLabel("Acepto firmar de forma electrónica").check();
  // Reading the privacy note opens on top and loses nothing.
  await tap(/Leer el aviso de privacidad/);
  await see("Qué guardamos");
  await tap(/Volver al acuerdo/);
  // Even leaving the page and coming back keeps the initials, name, boxes and drawing.
  await go("/privacy");
  await go("/agreement");
  await page.waitForTimeout(500);
  for (const n of [3, 8, 9]) {
    if ((await page.getByTestId(`initial-${n}`).getAttribute("aria-pressed")) !== "true") throw new Error(`initials on part ${n} were lost`);
  }
  if (!(await page.getByLabel("Acepto firmar de forma electrónica").isChecked())) throw new Error("consent box was cleared");
  await page.getByRole("button", { name: "Borrar" }).waitFor();
  await page.getByLabel(/Leí el aviso de privacidad/).check();
  await tap(/Firmar acuerdo/);
  await see("Falta la firma de Cuadrix");
  const rows = await admin(`cuadrix_agreements?select=owner_initials,owner_initialed,owner_signature_png,owner_ip,status&business_id=not.is.null&owner_sign_name=eq.Miguel%20Prueba&order=created_at.desc&limit=1`, { rest: true });
  const r = rows[0];
  if (!r || r.status !== "owner_signed" || r.owner_initials !== "MP" || r.owner_initialed.length !== 3) throw new Error(`agreement not saved right: ${JSON.stringify(r).slice(0, 200)}`);
  if (!r.owner_signature_png.startsWith("data:image/png;base64,")) throw new Error("drawn signature not saved");
});
await step("pilot-agreement-pdf", async () => {
  const res = await page.request.get(`${BASE}/agreement/pdf`);
  const body = await res.body();
  if (res.headers()["content-type"] !== "application/pdf" || body.subarray(0, 4).toString() !== "%PDF") throw new Error(`no PDF (${res.status()})`);
  fs.writeFileSync(path.join(OUT, "agreement-owner-signed.pdf"), body);
  // The HQ counter-sign shortcut is for the founder only, never a regular owner.
  await go("/agreement");
  if (await page.getByTestId("founder-countersign").count()) throw new Error("owner sees the founder counter-sign button");
  // The PDF goes to the share sheet on a phone; the app stays on the page.
  await page.evaluate(() => {
    window.__shared = [];
    navigator.canShare = () => true;
    navigator.share = async (d) => { window.__shared.push(...d.files.map((f) => ({ name: f.name, type: f.type, size: f.size }))); };
  });
  await page.getByTestId("agreement-pdf").click();
  await page.waitForFunction(() => window.__shared?.[0]?.type === "application/pdf", null, { timeout: 8000 }).catch(() => { throw new Error("PDF not shared"); });
  if (!/\/agreement$/.test(page.url())) throw new Error("PDF navigated away");
});
await step("english-switch", async () => {
  await go("/home");
  await page.getByRole("button", { name: "EN" }).first().click();
  await page.waitForLoadState("networkidle");
  await see("Customers");
  // The owner reads a saved estimate in the app's language (the mock AI tags its English).
  await go(`/estimates/${estimateId}`);
  await see("[EN] Pintura interior TEST");
  await go("/home");
  await page.getByRole("button", { name: "ES" }).first().click();
  await page.waitForLoadState("networkidle");
});
// A Spanish-speaking customer's deposit, as the app saves it: in English mode the owner reads none of it in Spanish.
await step("spanish-customer-deposit-follows-app-language", async () => {
  const rest = (table, body) => admin(table, { method: "POST", body, rest: true });
  const [{ business_id }] = await admin(`customers?select=business_id&id=eq.${customerB}`, { rest: true });
  const [est] = await rest("estimates", { business_id, customer_id: customerB, title: "Cerca de aluminio TEST", message: "", subtotal_cents: 1245461, total_cents: 1245461, status: "accepted" });
  await rest("estimate_items", { estimate_id: est.id, business_id, position: 0, kind: "material", description: "Ornamental aluminum panel", description_customer: "Panel de aluminio ornamental", quantity: 1, unit_price_cents: 1245461 });
  await rest("estimate_texts", { estimate_id: est.id, business_id, texts: {
    es: { title: "Cerca de aluminio TEST", message: "", lines: ["Panel de aluminio ornamental"] },
    en: { title: "Aluminum Fence TEST", message: "", lines: ["Ornamental aluminum panel"] },
  } });
  const [inv] = await rest("invoices", { business_id, customer_id: customerB, estimate_id: est.id, kind: "deposit", title: "Cerca de aluminio TEST", subtotal_cents: 311365, total_cents: 311365 });
  await rest("invoice_items", { invoice_id: inv.id, business_id, position: 0, kind: "other", description: "Depósito para empezar el trabajo (total del trabajo: $12,454.61)", description_customer: "", quantity: 1, unit_price_cents: 311365 });
  const [job] = await rest("jobs", { business_id, customer_id: customerB, estimate_id: est.id, title: "Cerca de aluminio TEST", day: new Date().toISOString().slice(0, 10) });
  const [doc] = await rest("customer_documents", { business_id, customer_id: customerB, estimate_id: est.id, kind: "change_order", title: `Orden de cambio 1 · Presupuesto #${est.number}`, body: "Agregar una puerta TEST", initial_each: false, amount_cents: 15000, new_total_cents: 1260461, language: "es" });
  const never = async (...words) => {
    const text = await page.innerText("main");
    for (const w of words) if (text.toLowerCase().includes(w.toLowerCase())) throw new Error(`"${w}" on ${page.url()}`);
  };

  await go("/home");
  await page.getByRole("button", { name: "EN" }).first().click();
  await see("Customers");
  await go(`/invoices/${inv.id}`);
  await see("Deposit to start the job (job total: $12,454.61)");
  await see("Aluminum Fence TEST");
  await never("Depósito", "Ornamental aluminum panel", "Cerca");
  await shot("deposit-in-english");
  await go(`/estimates/${est.id}`);
  await see("Ornamental aluminum panel");
  await see(`Change order 1 · Estimate #${est.number}`);
  await never("Panel de aluminio", "Cerca", "Orden de cambio");
  await go(`/schedule/${job.id}`);
  await see("Aluminum Fence TEST");
  await never("Cerca");
  await go(`/documents/${doc.id}`);
  await see("New job total");
  await never("Orden de cambio", "Nuevo total");
  await page.getByTestId("doc-read").click();
  await see("[EN] Agregar una puerta TEST");
  await see("Your customer signs the text below");
  await shot("document-in-english");

  // The customer still gets theirs in Spanish, and so does the owner in Spanish mode.
  await go(`/i/${inv.public_token}`);
  await see("Depósito para empezar el trabajo");
  await go("/home");
  await page.getByRole("button", { name: "ES" }).first().click();
  await see("Clientes");
  await go(`/invoices/${inv.id}`);
  await see("Depósito para empezar el trabajo");
  await never("Deposit to start", "Aluminum");
  await go(`/schedule/${job.id}`);
  await see("Cerca de aluminio TEST");
  await go(`/documents/${doc.id}`);
  await see("Orden de cambio");
  await never("Change order", "Aluminum");
});
// What the customer signed is what they're billed: signed change orders join the invoice.
await step("signed-change-orders-are-billed", async () => {
  const rest = (table, body) => admin(table, { method: "POST", body, rest: true });
  const [{ business_id }] = await admin(`customers?select=business_id&id=eq.${customerB}`, { rest: true });
  const accepted = async (title) => {
    const [est] = await rest("estimates", { business_id, customer_id: customerB, title, message: "", subtotal_cents: 100000, total_cents: 100000, status: "accepted" });
    await rest("estimate_items", { estimate_id: est.id, business_id, position: 0, kind: "labor", description: "Pintar TEST", description_customer: "", quantity: 1, unit_price_cents: 100000 });
    return est;
  };
  const change = (est, n, amount_cents, status, signed_at = new Date().toISOString()) => rest("customer_documents", {
    business_id, customer_id: customerB, estimate_id: est.id, kind: "change_order", title: `Orden de cambio ${n} · Presupuesto #${est.number}`,
    body: "Cambio TEST", initial_each: false, amount_cents, new_total_cents: 100000, language: "es", status, ...(status === "sent" ? {} : { signed_at }),
  });

  // Deposit, then the rest. The amount is typed the way a phone in Spanish does it: with a comma.
  const withDeposit = await accepted("Con depósito TEST");
  await go(`/estimates/${withDeposit.id}`);
  await page.fill('input[name="amount"]', "mil");
  await tap(/Crear factura de depósito/);
  await page.waitForURL(/invoice=deposit/);
  if ((await admin(`invoices?select=id&estimate_id=eq.${withDeposit.id}`, { rest: true })).length) throw new Error("an amount it couldn't read made a deposit anyway");
  await page.fill('input[name="amount"]', "250,50");
  await tap(/Crear factura de depósito/);
  await page.waitForURL(/\/invoices\//);
  await see("$250.50");
  await change(withDeposit, 1, 15000, "complete");
  await change(withDeposit, 2, -5000, "signed");
  await change(withDeposit, 3, 99900, "sent");
  await go(`/estimates/${withDeposit.id}`);
  await see("Cobrar el resto · $849.50");
  await tap(/Cobrar el resto/);
  await page.waitForURL(/\/invoices\//);
  await see(`Orden de cambio 1 · Presupuesto #${withDeposit.number}`);
  await see("-$50.00");
  await see("$1,100.00");
  await see("$849.50");
  if ((await page.innerText("main")).includes("Orden de cambio 3")) throw new Error("billed a change order nobody signed");
  const [rest2] = await admin(`invoices?select=public_token,total_cents&estimate_id=eq.${withDeposit.id}&kind=eq.balance`, { rest: true });
  if (rest2.total_cents !== 84950) throw new Error(`balance is ${rest2.total_cents}`);
  await go(`/i/${rest2.public_token}`);
  await see("Orden de cambio 2");
  await see("$849.50");

  // One invoice for the whole job, and a change signed after it was made.
  const whole = await accepted("Completo TEST");
  await change(whole, 1, 15000, "complete");
  await go(`/estimates/${whole.id}`);
  await tap(/Crear factura y cobrar/);
  await page.waitForURL(/\/invoices\//);
  await see("$1,150.00");
  await go(`/estimates/${whole.id}`);
  if (await page.getByTestId("change-not-billed").count()) throw new Error("says a billed change order isn't billed");
  await change(whole, 2, 20000, "complete");
  await go(`/estimates/${whole.id}`);
  await page.getByTestId("change-not-billed").waitFor();
  await see("+$200.00");
});

// Phones in Spanish type a comma for cents. It used to be dropped: 45,50 became $4,550.
await step("prices-with-a-comma", async () => {
  await go("/estimates/new");
  await page.locator('input[id^="p-"]').first().fill("45,50");
  await page.locator('input[id^="q-"]').first().fill("1,5");
  await see("$68.25");
  await page.locator('input[id^="p-"]').first().fill("1,200");
  await see("$1,800.00");
});

await step("owner-opens-demo", async () => {
  await go("/demo");
  await page.waitForURL(/\/home/);
  await see("Volver a mi cuenta");
});
await step("demo-translated-chat", async () => {
  await go("/messages");
  await see("Sarah Mitchell");
  await link(/Sarah Mitchell/);
  await see("¿Podrían empezar después del 5?");
  await see("Could you start after the 5th?");
  await page.fill('textarea[name="text"]', "Claro, empezamos el 6");
  await tap(/^Enviar$/);
  await see("[EN] Claro, empezamos el 6");
  await see("Demo: no se envió");
  // The sample customer answers a few seconds later.
  // innerText follows CSS uppercase, so count without case.
  const answers = async () => (await page.innerText("main")).toLowerCase().split("lo que escribió").length;
  const before = await answers();
  const until = Date.now() + 20000;
  while ((await answers()) <= before) {
    if (Date.now() > until) throw new Error("the sample customer never answered");
    await page.waitForTimeout(500);
  }
});
await step("demo-hear-it-matches-its-label", async () => {
  // Taps the first "Hear it" and returns what was read, and by which voice.
  const heard = async (label) => {
    const button = page.getByRole("button", { name: label }).first();
    const [request] = await Promise.all([page.waitForRequest(/part=speech/), button.click()]);
    // The first tap makes the sound file. Let it finish: asking twice at once made the local file storage answer 500.
    await (await request.response())?.finished().catch(() => {});
    const res = await page.request.get(request.url());
    if (!res.ok()) throw new Error(`"${label}" answered ${res.status()}`);
    return (await res.body()).toString();
  };
  const chat = page.url();
  const spanish = await heard("Escuchar en español");
  if (!/-es: .*(gracias|Quedaron)/i.test(spanish)) throw new Error(`"Escuchar en español" read: ${spanish}`);
  // Same message with the app in English: its English words, not the Spanish made a moment ago.
  await go("/home");
  await page.getByRole("button", { name: "EN" }).first().click();
  await see("Customers");
  await page.goto(chat, { waitUntil: "networkidle" });
  await see("Hear it in English");
  const english = await heard("Hear it in English");
  if (!/-en: .*thank/i.test(english)) throw new Error(`"Hear it in English" read: ${english}`);
  const bubble = await page.locator("li", { has: page.getByTestId("chat-hear") }).first().innerText();
  // The button may still say "Getting it ready…", so compare with the Spanish text instead.
  if (!bubble.includes("thank you") || bubble.indexOf("thank you") > bubble.indexOf("gracias")) throw new Error(`the English isn't on top: ${bubble}`);
  // Sarah wrote in English: the Spanish underneath is the translation, not "what they wrote".
  if (!/in spanish/i.test(bubble) || /what they wrote/i.test(bubble)) throw new Error(`wrong label under the message: ${bubble}`);
  // What the owner sent is in English on top too, with their own words underneath.
  const sent = await page.locator("li", { hasText: "Le mando el precio" }).first().innerText();
  if (!/^I'll send you the price[\s\S]*you wrote[\s\S]*Le mando el precio/i.test(sent.trim())) throw new Error(`sent message isn't in English first: ${sent}`);
  await shot("demo-chat-english");
  await go("/messages");
  const previews = await page.getByTestId("chat-preview").allInnerTexts();
  if (previews.length < 2 || previews.some((p) => /[¿¡áéíóúñ]/.test(p))) throw new Error(`list previews not in English: ${previews.join(" | ")}`);
  await shot("demo-list-english");
  await go("/home");
  await page.getByRole("button", { name: "ES" }).first().click();
  await see("Clientes");
});
await step("demo-back-to-owner", async () => {
  await tap(/Volver a mi cuenta/);
  await page.waitForURL(/\/home/);
  await see("Miguel");
  if ((await page.innerText("body")).includes("Demo:")) throw new Error("still in the demo");
});
await step("message-link-opened-in-the-demo", async () => {
  await go("/demo");
  await page.waitForURL(/\/home/);
  // Like the "new message" link in WhatsApp: it's about the owner's real customer, not the demo.
  await go(`/messages/${customerA}`);
  await see("Aquí estás en la demo");
  if ((await page.innerText("body")).includes("Testcustomer")) throw new Error("the demo shows the real customer's name");
  await shot("link-opened-in-demo");
  await tap(/Ir a mi cuenta y abrirlo/);
  await page.waitForURL(new RegExp(`/messages/${customerA}$`));
  await see("Jane Testcustomer");
  if ((await page.innerText("body")).includes("Demo:")) throw new Error("still in the demo");
});
await step("report-link-opened-in-the-demo", async () => {
  await go("/demo");
  await page.waitForURL(/\/home/);
  await go("/report?link=1");
  await see("Aquí estás en la demo");
  await tap(/Ir a mi cuenta y abrirlo/);
  await page.waitForURL(/\/report$/);
  await see("Rivera Painting TEST");
});
/** Runs with a new phone that isn't signed in. */
async function onNewPhone(fn) {
  const other = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1, locale: "es-US" });
  const phone = page;
  page = await other.newPage();
  try { await fn(); } finally { await other.close(); page = phone; }
}
/** Signs in with the emailed code on the sign-in page that is open. */
async function typeCode(email) {
  const made = await admin("generate_link", { method: "POST", body: { type: "magiclink", email } });
  await typeEmail(email);
  await tap(/Ya tengo un código/);
  await page.getByLabel("Código").fill(made.email_otp ?? made.properties?.email_otp);
  await page.getByRole("button", { name: /^Entrar$/ }).click();
}
await step("message-link-opens-after-signing-in-with-a-code", () => onNewPhone(async () => {
  await go(`/messages/${customerA}`);
  await page.waitForURL(/\/login\?next=/);
  await see("Entra y te llevamos directo");
  await shot("link-opened-signed-out");
  await typeCode(EMAIL);
  await page.waitForURL(new RegExp(`/messages/${customerA}$`));
  await see("Jane Testcustomer");
}));
await step("message-link-opens-after-signing-in-with-the-emailed-link", () => onNewPhone(async () => {
  await go(`/messages/${customerA}`);
  await page.waitForURL(/\/login\?next=/);
  await fakeOtp(200, {});
  await typeEmail(EMAIL);
  await tap(/Enviar código/);
  await page.getByLabel("Código").waitFor();
  await page.unroute(OTP);
  await go(`/auth/callback?token_hash=${await signInToken(EMAIL)}&type=magiclink`);
  await page.waitForURL(new RegExp(`/messages/${customerA}$`));
  await see("Jane Testcustomer");
}));
await step("sign-in-never-leaves-this-site", () => onNewPhone(async () => {
  await go("/login?next=//example.com/x");
  await typeCode(EMAIL);
  await page.waitForURL(`${BASE}/home`);
}));
await step("signed-in-on-a-second-phone", async () => {
  const other = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1, locale: "es-US" });
  secondPhone = await other.newPage();
  await secondPhone.goto(`${BASE}/auth/callback?token_hash=${await signInToken(EMAIL)}&type=magiclink`, { waitUntil: "networkidle" });
  if (!/\/home/.test(secondPhone.url())) throw new Error(`second phone ended on ${secondPhone.url()}`);
});
await step("sign-out", async () => {
  await go("/settings");
  await unfold("settings-account");
  await tap(/Salir|Cerrar sesión/);
  await page.waitForURL(/\/login/);
});
await step("sign-out-leaves-other-phone-signed-in", async () => {
  // Signing out on one phone must not sign the owner out everywhere (Supabase's default does).
  // Ask Supabase itself: a revoked session is refused even while its access token hasn't expired.
  const cookies = (await secondPhone.context().cookies()).filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const raw = cookies.map((c) => c.value).join("");
  const session = JSON.parse(raw.startsWith("base64-") ? Buffer.from(raw.slice(7), "base64url").toString() : decodeURIComponent(raw));
  const res = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SB_SECRET, Authorization: `Bearer ${session.access_token}` } });
  if (!res.ok) throw new Error(`the other phone was signed out too (Supabase says ${res.status})`);
  await secondPhone.goto(`${BASE}/settings`, { waitUntil: "networkidle" });
  if (/\/login/.test(secondPhone.url())) throw new Error("the other phone was signed out too");
  await see("Ajustes", secondPhone);
  await secondPhone.context().close();
});

if (PHONE_LOGIN) {
  await step("sign-in-page-offers-email-text-whatsapp", async () => {
    await go("/login");
    await see("¿Cómo quieres recibir tu código?");
    for (const way of ["Correo", "Texto", "WhatsApp"]) await page.getByRole("button", { name: way, exact: true }).waitFor();
    await page.getByRole("button", { name: "Texto", exact: true }).click();
    await see("agrega tu celular en Ajustes");
  });
  await step("sign-in-by-text-reaches-same-account", async () => {
    await signInByPhone("Texto", "914-555-0142");
    await page.waitForURL(/\/home|\/onboarding/);
    if (/onboarding/.test(page.url())) throw new Error("text sign-in made a second, empty account");
    await see("Miguel");
  });
  await step("sign-in-remembers-text-choice", async () => {
    await go("/settings");
    await unfold("settings-account");
    await tap(/Salir|Cerrar sesión/);
    await page.waitForURL(/\/login/);
    await see("Tu número de celular");
  });
  await step("new-owner-signs-up-by-whatsapp", async () => {
    await signInByPhone("WhatsApp", "(914) 555-0143");
    await page.waitForURL(/\/onboarding/);
    await page.fill("#name", "WhatsApp Roofing TEST");
    await pickTrade("roofing");
    await tap(/Guardar y seguir/);
    await page.waitForURL(/\/home/);
  });
  await step("phone-owner-adds-email", async () => {
    const newEmail = `wa-${run}@cuadrix-test.local`;
    await go("/settings");
    await unfold("settings-account");
    await see("Sin correo");
    await tap(/Agregar correo/);
    await page.getByLabel("Correo nuevo").fill(newEmail);
    await tap(/Enviar código/);
    await see("Escribe el código que enviamos a");
    // Local Supabase keeps sent emails in Mailpit; read the code from there.
    let token = "";
    for (let i = 0; i < 20 && !token; i++) {
      const list = await fetch(`http://127.0.0.1:54324/api/v1/search?query=to:${encodeURIComponent(newEmail)}`).then((r) => r.json()).catch(() => null);
      const id = list?.messages?.[0]?.ID;
      if (id) {
        const msg = await fetch(`http://127.0.0.1:54324/api/v1/message/${id}`).then((r) => r.json());
        token = (msg.Text || msg.HTML || "").match(/\b(\d{6})\b/)?.[1] ?? "";
      }
      if (!token) await page.waitForTimeout(500);
    }
    if (!token) throw new Error("no confirmation email arrived");
    await page.getByLabel("Código").fill(token);
    await tap(/Confirmar/);
    await see("Ya puedes entrar con tu correo");
    await see(newEmail);
    await go("/settings");
    await unfold("settings-account");
    await tap(/Salir|Cerrar sesión/);
    await page.waitForURL(/\/login/);
    await page.evaluate(() => localStorage.clear());
  });
  await step("message-link-opened-in-another-owners-account", async () => onNewPhone(async () => {
    await go(`/auth/callback?token_hash=${await signInToken(`wa-${run}@cuadrix-test.local`)}&type=magiclink`);
    await go(`/messages/${customerA}`);
    await see("No encontramos esto en esta cuenta");
    if ((await page.innerText("body")).includes("Testcustomer")) throw new Error("another owner sees the customer's name");
    await shot("link-opened-in-another-account");
    await tap(/Entrar con otra cuenta/);
    await page.waitForURL(/\/login\?next=/);
    await typeCode(EMAIL);
    await page.waitForURL(new RegExp(`/messages/${customerA}$`));
    await see("Jane Testcustomer");
  }));
}

// ---------- Cuadrix HQ and admin mode (run-local.sh makes FOUNDER_EMAIL the founder) ----------
const FOUNDER_EMAIL = process.env.FOUNDER_EMAIL || "";
if (FOUNDER_EMAIL) {
  let businessId = "";
  await step("founder-signs-in-to-hq", async () => {
    await admin("users", { method: "POST", body: { email: FOUNDER_EMAIL, email_confirm: true } }).catch(() => null);
    await go(`/auth/callback?token_hash=${await signInToken(FOUNDER_EMAIL)}&type=magiclink`);
    await go("/founder");
    await see("Cuadrix HQ");
    const rows = await admin(`business_members?select=business_id&user_id=eq.${ownerId}`, { rest: true });
    businessId = rows[0].business_id;
  });
  await step("hq-laptop-side-menu", async () => {
    const laptopCtx = await browser.newContext(LAPTOP);
    const phone = page;
    page = await laptopCtx.newPage();
    watch(page);
    try {
      await go(`/auth/callback?token_hash=${await signInToken(FOUNDER_EMAIL)}&type=magiclink`);
      await go("/founder/owners");
      await page.getByTestId("invite-owner").locator("summary").click();
      await page.getByLabel(/Owner's name/).fill("Luis Pérez");
      await page.getByLabel(/Business name/).fill("Luis Family TEST");
      await see("Hola Luis. Este es tu enlace");
      await see("/hola?dueno=Luis%20P%C3%A9rez&negocio=Luis%20Family%20TEST&lang=es");
      await shot("hq-invite", true);
      await see("Cuadrix HQ");
      // The HQ menu runs down the left; pages sit beside it.
      const nav = await page.getByTestId("founder-nav").boundingBox();
      const main = await page.locator("main").first().boundingBox();
      if (!nav || !main) throw new Error("HQ menu or page missing");
      if (nav.width > 240 || main.x < nav.x + nav.width) throw new Error("HQ menu is not beside the page");
      await shot("hq-laptop");
    } finally {
      await laptopCtx.close();
      page = phone;
    }
  });
  await step("hq-owner-page-fits-a-phone", async () => {
    await go(`/founder/owners/${businessId}`);
    await see("Admin mode");
    // The name gets the full width; Call/WhatsApp/Email sit on their own row below it.
    const name = await page.locator("main h2").first().boundingBox();
    const email = await page.locator('main a[href^="mailto:"]').first().boundingBox();
    if (!name || !email) throw new Error("owner name or Email button missing");
    if (email.y < name.y + name.height - 1) throw new Error("contact buttons still squeeze the owner's name");
  });
  await step("admin-mode-opens-owner-app", async () => {
    await tap(/Open their app/);
    await page.waitForURL(/\/home/);
    await see("Admin mode");
  });
  await step("admin-mode-money-locked", async () => {
    await go("/money");
    await see("is private");
    await go("/report");
    await see("is private");
  });
  await step("admin-mode-own-link-leaves-admin-mode", async () => {
    await go(`/messages/${businessId}`);
    await page.getByTestId("not-found").getByRole("button").waitFor();
    await go(`/founder/owners/${businessId}?link=1`);
    await page.getByTestId("not-found").getByRole("button").click();
    await page.waitForURL(new RegExp(`/founder/owners/${businessId}$`));
    await tap(/Open their app/);
    await page.waitForURL(/\/home/);
  });
  await step("admin-mode-exit", async () => {
    await link(/^Exit$/);
    await page.waitForURL(/\/founder\/owners\//);
    await see("opened the app");
  });
  await step("hq-countersigns-agreement", async () => {
    await see("your turn to counter-sign");
    await link(/your turn to counter-sign/);
    await page.waitForURL(/\/founder\/agreements\//);
    await see("Counter-sign for Cuadrix");
    await page.fill("#sign_name", "Michael Founder TEST");
    await page.locator('input[name="consent"]').check();
    await tap(/^Counter-sign$/);
    await see("Cuadrix signed");
    const rows = await admin(`cuadrix_agreements?select=status&business_id=eq.${businessId}`, { rest: true });
    if (rows[0]?.status !== "complete") throw new Error("agreement not complete");
    if (MOCK_TWILIO) {
      // The owner gets their signed copy on WhatsApp right away.
      const last = (await (await fetch(`${MOCK_TWILIO}/sent`)).json()).at(-1);
      if (last?.To !== "whatsapp:+19145550100" || !JSON.parse(last.ContentVariables ?? "{}")["2"]?.endsWith("/agreement?link=1")) {
        throw new Error(`owner not sent their signed copy: ${JSON.stringify(last)}`);
      }
      await see("Signed copy sent to the owner on WhatsApp");
    }
  });
  await step("hq-signed-pdf", async () => {
    const id = new URL(page.url()).pathname.split("/").pop();
    const res = await page.request.get(`${BASE}/founder/agreements/${id}/pdf`);
    const body = await res.body();
    if (res.headers()["content-type"] !== "application/pdf" || body.subarray(0, 4).toString() !== "%PDF") throw new Error(`no PDF (${res.status()})`);
    fs.writeFileSync(path.join(OUT, "agreement-both-signed.pdf"), body);
  });
  await step("hq-problems-list-and-fix", async () => {
    await go("/founder/problems");
    await see("el total no cambió");
    const item = page.getByTestId("problem-item").filter({ hasText: "el total no cambió" }).first();
    if (!(await item.getByTestId("help-summary").innerText()).startsWith("[EN SUMMARY]")) throw new Error("no English summary in HQ");
    if (!(await item.getByAltText("Screenshot").count())) throw new Error("no screenshot in HQ");
    const src = await item.getByAltText("Screenshot").getAttribute("src");
    const img = await page.request.get(src);
    if (!img.ok() || !String(img.headers()["content-type"]).startsWith("image/")) throw new Error(`screenshot link broken (${img.status()})`);
    await item.locator('textarea[name="reply"]').fill("I want to thank you, it works now");
    await item.getByRole("button", { name: /Done/ }).click();
    // Wait for the save itself, not just the page: the button posts in the background.
    let rows = [];
    for (const until = Date.now() + 15000; Date.now() < until; await page.waitForTimeout(300)) {
      rows = await admin(`problem_reports?select=status,reply&note=like.*PRUEBA*`, { rest: true });
      if (rows[0]?.status === "fixed") break;
    }
    if (rows[0]?.status !== "fixed" || !rows[0]?.reply.startsWith("[ES] I want to thank you")) throw new Error(`not marked fixed: ${JSON.stringify(rows)}`);
    await go("/founder/problems?status=fixed");
    await see("el total no cambió");
  });
  await step("hq-call-delay", async () => {
    await go("/founder/usage");
    const delay = page.getByTestId("call-delay");
    await delay.scrollIntoViewIfNeeded();
    if (!/\d\.\d s \(slowest/.test(await delay.innerText())) throw new Error(await delay.innerText());
    await shot("hq-call-delay");
  });
  await step("hq-referrals-link-counts-and-credits", async () => {
    await go("/founder/referrals");
    await see("Beto Link TEST");
    const card = page.getByTestId("founder-referral").filter({ hasText: "Beto Link TEST" });
    await card.locator('select[name="business_id"]').selectOption(betoBusinessId);
    await card.getByRole("button", { name: "Link" }).click();
    let rows = [];
    for (const until = Date.now() + 15000; Date.now() < until; await page.waitForTimeout(500)) {
      rows = await admin(`referrals?select=status,paid_months&friend_name=eq.Beto%20Link%20TEST`, { rest: true });
      if (rows[0]?.status === "counted") break;
    }
    if (rows[0]?.status !== "counted" || rows[0]?.paid_months !== 3) throw new Error(`referral not counted: ${JSON.stringify(rows)}`);
    // One Empresa referral = 3 months of Empresa = $597.
    const credits = await admin(`referral_credits?select=amount_cents&business_id=eq.${businessId}`, { rest: true });
    if (credits.length !== 1 || credits[0].amount_cents !== 59700) throw new Error(`wrong credit: ${JSON.stringify(credits)}`);
    await go("/founder/referrals?status=counted");
    await see("paid 3 of 3 months");
  });
  await step("founder-reads-lupes-answers", async () => {
    await go("/founder/lupe");
    await see("[EN] 1. Toca Ajustes y luego Precios TEST");
    await see("Passed to you: billing or refund");
    await go("/founder/problems");
    await see("Call back (914) 555-0144, in the evening (their time)");
    await shot("founder-call-back");
    await go("/founder/lupe");
    await shot("founder-lupe");
  });
  await step("owner-sees-referral-credit", async () => {
    await go(`/auth/callback?token_hash=${await signInToken(EMAIL)}&type=magiclink`);
    await go("/referrals");
    await see("1 amigo ya cuenta");
    await see("Has ganado $597.00 de descuento");
    await see("¡Ya cuenta!");
    await see("Cuando cuenten 2 amigos más, tu total sube a 6 meses de crédito");
  });
  await step("owner-sees-problem-fixed", async () => {
    await go("/help");
    await see("Listo");
    await see("[ES] I want to thank you, it works now");
  });
  // The hidden safety ceiling: a business that costs $25+ in a day pauses on its own.
  const transcribe = () => page.request.post(`${BASE}/api/transcribe`, { headers: { "content-type": "audio/webm" }, data: Buffer.from("fake audio") });
  await step("safety-ceiling-pauses-by-itself", async () => {
    await admin("usage_events", { method: "POST", rest: true, body: { business_id: businessId, kind: "voice", units: 1, cost_micros: 30_000_000 } });
    const res = await transcribe();
    if (res.status() !== 429) throw new Error(`not paused (${res.status()})`);
    const notes = await admin(`founder_notes?select=body&business_id=eq.${businessId}&body=like.${encodeURIComponent("*Safety ceiling:*")}`, { rest: true });
    if (notes.length !== 1) throw new Error(`no HQ note: ${JSON.stringify(notes)}`);
    if (MOCK_TWILIO) {
      const last = (await (await fetch(`${MOCK_TWILIO}/sent`)).json()).at(-1);
      if (!JSON.stringify(last).includes("Safety ceiling")) throw new Error(`founder not told on WhatsApp: ${JSON.stringify(last)}`);
    }
    // Still paused on the next try, with no second note.
    if ((await transcribe()).status() !== 429) throw new Error("unpaused by itself");
  });
  await step("hq-unpause-one-tap", async () => {
    await go(`/auth/callback?token_hash=${await signInToken(FOUNDER_EMAIL)}&type=magiclink`);
    await go(`/founder/owners/${businessId}`);
    await see("Paused by the safety ceiling");
    await shot("hq-safety-paused");
    await page.getByTestId("safety-paused").getByRole("button", { name: /Unpause/ }).click();
    await page.getByTestId("safety-paused").waitFor({ state: "detached" });
    await go(`/auth/callback?token_hash=${await signInToken(EMAIL)}&type=magiclink`);
    if ((await transcribe()).status() === 429) throw new Error("still paused after Unpause");
  });

  // ---------- Keeping an eye on the app: crashes, quiet owners, the Monday summary ----------
  const CRON = { headers: { Authorization: `Bearer ${process.env.CRON_SECRET || ""}` } };
  const twilioSent = async () => (MOCK_TWILIO ? (await fetch(`${MOCK_TWILIO}/sent`)).json() : []);
  await step("crash-is-caught-counted-and-alerted", async () => {
    // A separate tab, so the test's own "no page errors" rule doesn't trip on purpose.
    const crashTab = await ctx.newPage();
    await crashTab.goto(`${BASE}/home`, { waitUntil: "networkidle" });
    await crashTab.evaluate(() => {
      setTimeout(() => { throw new Error("PRUEBA crash 1"); }, 0);
      setTimeout(() => { throw new Error("PRUEBA crash 2"); }, 10);
    });
    let rows = [];
    for (const until = Date.now() + 15000; Date.now() < until; await page.waitForTimeout(500)) {
      rows = await admin(`app_errors?select=count,source,path,status,alerted_at&message=like.*PRUEBA%20crash*`, { rest: true });
      if (rows[0]?.count >= 2) break;
    }
    await crashTab.close();
    if (rows.length !== 1 || rows[0].count !== 2 || rows[0].source !== "phone" || rows[0].path !== "/home") throw new Error(`crash not counted as one: ${JSON.stringify(rows)}`);
    if (MOCK_TWILIO) {
      const alert = (await twilioSent()).find((m) => m.To === "whatsapp:+19144691769" && String(m.ContentVariables ?? "").includes("PRUEBA crash"));
      if (!alert) throw new Error("Michael got no WhatsApp about the new crash");
    }
  });
  await step("app-open-is-recorded", async () => {
    const rows = await admin(`business_activity?select=last_seen_at&business_id=eq.${businessId}`, { rest: true });
    if (!rows[0]?.last_seen_at) throw new Error("opening the app was not recorded");
  });
  await step("monday-summary-sent-once", async () => {
    if ((await page.request.get(`${BASE}/api/cron/weekly`)).status() !== 401) throw new Error("cron runs without the secret");
    const first = await (await page.request.get(`${BASE}/api/cron/weekly`, CRON)).json();
    if (!first.ok || first.sent < 1) throw new Error(`weekly summary not sent: ${JSON.stringify(first)}`);
    const mine = (list) => list.filter((m) => m.To === "whatsapp:+19145550100" && String(m.ContentVariables ?? "").includes("/report"));
    const msgs = mine(await twilioSent());
    if (MOCK_TWILIO && msgs.length !== 1) throw new Error(`owner should get 1 summary, got ${msgs.length}`);
    if (MOCK_TWILIO) {
      const v = JSON.parse(msgs[0].ContentVariables);
      if (v["1"] !== "Miguel" || !v["3"].startsWith("$")) throw new Error(`summary values look wrong: ${msgs[0].ContentVariables}`);
    }
    await page.request.get(`${BASE}/api/cron/weekly`, CRON);
    if (MOCK_TWILIO && mine(await twilioSent()).length !== 1) throw new Error("summary sent twice in one week");
  });
  await step("monday-summary-off-switch", async () => {
    await go("/settings");
    const card = page.getByTestId("weekly-summary");
    await unfold("settings-customers");
    await card.getByText("Encendido").waitFor();
    await card.getByRole("button", { name: "Apagar" }).click();
    await page.waitForURL(/saved=weekly/);
    await page.getByTestId("weekly-summary").getByText("Apagado").waitFor();
    const prefs = await admin(`business_prefs?select=weekly_summary&business_id=eq.${businessId}`, { rest: true });
    if (prefs[0]?.weekly_summary !== false) throw new Error("summary not turned off");
  });
  await step("daily-check-tells-michael-about-quiet-owner", async () => {
    const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
    await admin(`business_activity?business_id=eq.${businessId}`, { method: "PATCH", rest: true, body: { last_seen_at: weekAgo, quiet_alerted_at: null } });
    const first = await (await page.request.get(`${BASE}/api/cron/daily`, CRON)).json();
    if (!first.sent || !String(first.line).includes("Rivera Painting TEST (7 days)")) throw new Error(`daily check: ${JSON.stringify(first)}`);
    const second = await (await page.request.get(`${BASE}/api/cron/daily`, CRON)).json();
    if (String(second.line ?? "").includes("Rivera Painting TEST")) throw new Error("quiet owner reported twice");
  });
  await step("daily-check-tells-michael-about-missing-backup", async () => {
    const row = { name: `e2e-${run}`, saved_at: new Date(Date.now() - 30 * 3600 * 1000).toISOString() };
    await admin("backup_runs", { method: "POST", rest: true, body: row });
    const late = await (await page.request.get(`${BASE}/api/cron/daily`, CRON)).json();
    if (!late.sent || !String(late.line).includes("backup is missing")) throw new Error(`missing backup: ${JSON.stringify(late)}`);
    const now = new Date().toISOString();
    await admin(`backup_runs?name=eq.${row.name}`, { method: "PATCH", rest: true, body: { saved_at: now, restore_tested_at: now } });
    const fine = await (await page.request.get(`${BASE}/api/cron/daily`, CRON)).json();
    if (/backup/i.test(String(fine.line ?? ""))) throw new Error(`healthy backup reported: ${JSON.stringify(fine)}`);
  });
  await step("hq-errors-and-quiet-owner", async () => {
    await go(`/auth/callback?token_hash=${await signInToken(FOUNDER_EMAIL)}&type=magiclink`);
    await go("/founder");
    await page.getByTestId("quiet-owner").filter({ hasText: "Rivera Painting TEST" }).waitFor();
    await go("/founder/errors");
    const item = page.getByTestId("error-item").filter({ hasText: "PRUEBA crash" }).first();
    await item.getByText("2×").waitFor();
    await item.getByRole("button", { name: /Fixed/ }).click();
    for (const until = Date.now() + 15000; Date.now() < until; await page.waitForTimeout(300)) {
      const rows = await admin(`app_errors?select=status&message=like.*PRUEBA%20crash*`, { rest: true });
      if (rows[0]?.status === "fixed") break;
    }
    await go("/founder/errors?status=fixed");
    await see("PRUEBA crash");
  });
  // A second tap in the same spot must not close the next card.
  await step("hq-fixed-twice-closes-one-error", async () => {
    const soon = Date.now() + 60_000; // newest, so they are the top two cards
    await admin("app_errors", { method: "POST", rest: true, body: [1, 2].map((n) => ({
      fingerprint: `double-tap-${run}-${n}`, source: "phone", message: `DOUBLE ${run} card ${n}`, last_seen: new Date(soon - n * 1000).toISOString(),
    })) });
    await go("/founder/errors");
    const card = page.getByTestId("error-item").filter({ hasText: `DOUBLE ${run} card 1` });
    const button = await card.getByRole("button", { name: /Fixed/ }).boundingBox();
    const tapSpot = () => page.mouse.click(button.x + button.width / 2, button.y + button.height / 2);
    await tapSpot();
    await card.getByText("Done, moved to its tab").waitFor();
    await tapSpot();
    await page.waitForTimeout(1500);
    const rows = await admin(`app_errors?select=message,status&fingerprint=like.double-tap-${run}*&order=message`, { rest: true });
    if (rows.map((r) => r.status).join() !== "fixed,new") throw new Error(`expected fixed,new but got ${rows.map((r) => r.status).join()}`);
  });
}

// ---------- Store app (App Store / Google Play shell) and "Delete my account" ----------
{
  const mainPage = page;
  const STORE_EMAIL = `store-${run}@cuadrix-test.local`;
  const PUSH_TOKEN = `e2e-push-token-${run}`;
  const storeCtx = await browser.newContext({
    ...devices["iPhone 13"], deviceScaleFactor: 1, locale: "es-US", timezoneId: "America/New_York",
    userAgent: `${devices["iPhone 13"].userAgent} CuadrixApp`,
  });
  // A stand-in for the native bridge the store app gives the page (Capacitor).
  await storeCtx.addInitScript((token) => {
    const listeners = {};
    let state = "prompt";
    window.__pushAsked = 0;
    window.Capacitor = {
      isNativePlatform: () => true,
      getPlatform: () => "ios",
      Plugins: {
        PushNotifications: {
          checkPermissions: async () => ({ receive: state }),
          requestPermissions: async () => { window.__pushAsked += 1; state = "granted"; return { receive: state }; },
          register: async () => { setTimeout(() => (listeners.registration || []).forEach((f) => f({ value: token })), 50); },
          addListener: async (event, fn) => { (listeners[event] ||= []).push(fn); return { remove: async () => {} }; },
        },
      },
    };
  }, PUSH_TOKEN);
  page = await storeCtx.newPage();
  watch(page);
  let storeUserId = "";

  await step("store-app-owner-signs-up", async () => {
    const created = await admin("users", { method: "POST", body: { email: STORE_EMAIL, email_confirm: true } });
    storeUserId = created.id ?? created.user?.id;
    await go(`/auth/callback?token_hash=${await signInToken(STORE_EMAIL)}&type=magiclink`);
    await page.waitForURL(/onboarding|home/);
    await page.fill("#name", "Store App Fences TEST");
    await page.fill("#owner_name", "Ana Tienda");
    await page.fill("#phone", "(914) 555-0177");
    await pickTrade("fencing");
    await tap(/Guardar y seguir/);
    await page.waitForURL(/\/home/);
  });
  await step("store-app-asks-for-notices-and-saves-phone", async () => {
    await page.getByTestId("push-ask").waitFor();
    await page.getByTestId("push-ask").getByRole("button", { name: "Activar avisos" }).click();
    let rows = [];
    for (const until = Date.now() + 10000; Date.now() < until && !rows.length; await page.waitForTimeout(300)) {
      rows = await admin(`push_devices?select=user_id,platform,lang&token=eq.${PUSH_TOKEN}`, { rest: true });
    }
    if (rows[0]?.user_id !== storeUserId || rows[0]?.platform !== "ios") throw new Error(`push device not saved: ${JSON.stringify(rows)}`);
    if ((await page.evaluate(() => window.__pushAsked)) !== 1) throw new Error("phone permission not asked once");
    await go("/home");
    await page.waitForTimeout(800);
    if (await page.getByTestId("push-ask").count()) throw new Error("asked again after saying yes");
  });
  await step("new-owner-signs-and-returns-to-first-steps", async () => {
    await go("/home");
    await page.getByTestId("first-agreement").click();
    await page.waitForURL(/\/agreement/);
    for (const n of [3, 8, 9]) await page.getByTestId(`initial-${n}`).click();
    await page.getByTestId("signature-pad").evaluate((c) => {
      const r = c.getBoundingClientRect();
      const fire = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: r.left + x, clientY: r.top + y }));
      fire("pointerdown", 20, 80);
      for (const [x, y] of [[60, 30], [110, 90], [160, 40], [220, 100]]) fire("pointermove", x, y);
      fire("pointerup", 220, 100);
    });
    await page.getByLabel("Acepto firmar de forma electrónica").check();
    await page.getByLabel(/Leí el aviso de privacidad/).check();
    await tap(/Firmar acuerdo/);
    await page.waitForURL(/\/home$/);
    await page.getByTestId("first-agreement-done").waitFor();
    // The next step is the green one.
    await page.locator('[data-testid="first-business"].bg-brand').waitFor();
  });
  await step("store-app-plan-has-no-prices-or-buy-buttons", async () => {
    await go("/plan");
    await page.getByTestId("plan-store-app").waitFor();
    const body = await page.innerText("body");
    if (/\$\d/.test(body)) throw new Error("a price shows in the store app");
    if (await page.locator('form[action="/plan/checkout"], form[action="/plan/portal"]').count()) throw new Error("a buy/manage button shows in the store app");
  });
  await step("plan-in-browser-still-shows-prices", async () => {
    const browserPage = await (await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1, locale: "es-US" })).newPage();
    await browserPage.goto(`${BASE}/auth/callback?token_hash=${await signInToken(STORE_EMAIL)}&type=magiclink`, { waitUntil: "networkidle" });
    await browserPage.goto(`${BASE}/plan`, { waitUntil: "networkidle" });
    if (!/\$\d/.test(await browserPage.innerText("body"))) throw new Error("prices missing on the website");
    await browserPage.context().close();
  });
  await step("delete-account-asks-to-type-borrar", async () => {
    await go("/settings");
    await unfold("settings-account");
    await page.getByTestId("settings-delete-account").click();
    await page.waitForURL(/\/delete-account/);
    await see("No se puede deshacer");
    await page.getByTestId("delete-confirm").fill("borrar no");
    await page.getByTestId("delete-submit").click();
    await see("Escribe BORRAR para confirmar.");
  });
  await step("delete-account-signs-out-and-records-request", async () => {
    await page.getByTestId("delete-confirm").fill("borrar");
    await page.getByLabel(/Por qué te vas/).fill("Prueba de borrado");
    await page.getByTestId("delete-submit").click();
    await page.waitForURL(/\/login\?deleted=1/);
    await page.getByTestId("login-deleted").waitFor();
    const reqs = await admin(`account_deletion_requests?select=id,business_name,role,done_at&user_id=eq.${storeUserId}`, { rest: true });
    if (reqs[0]?.business_name !== "Store App Fences TEST" || reqs[0]?.role !== "owner") throw new Error(`request: ${JSON.stringify(reqs)}`);
    const devicesLeft = await admin(`push_devices?select=id&user_id=eq.${storeUserId}`, { rest: true });
    if (devicesLeft.length) throw new Error("the phone still gets notices");
    await go("/home");
    if (!/\/login/.test(page.url())) throw new Error("still signed in after deleting");
  });
  if (process.env.FOUNDER_EMAIL) {
    await step("hq-deletes-the-account", async () => {
      await go(`/auth/callback?token_hash=${await signInToken(process.env.FOUNDER_EMAIL)}&type=magiclink`);
      await go("/founder");
      const item = page.getByTestId("founder-deletion").filter({ hasText: "Store App Fences TEST" });
      await item.waitFor();
      await item.getByRole("checkbox").check();
      await item.getByRole("button", { name: "Delete now" }).click();
      let gone = false;
      for (const until = Date.now() + 15000; Date.now() < until && !gone; await page.waitForTimeout(400)) {
        gone = !(await admin(`businesses?select=id&name=eq.Store%20App%20Fences%20TEST`, { rest: true })).length;
      }
      if (!gone) throw new Error("business not deleted");
      const user = await fetch(`${SB_URL}/auth/v1/admin/users/${storeUserId}`, { headers: { apikey: SB_SECRET, Authorization: `Bearer ${SB_SECRET}` } });
      if (user.status !== 404) throw new Error(`sign-in still exists (${user.status})`);
      const reqs = await admin(`account_deletion_requests?select=done_at&user_id=eq.${storeUserId}`, { rest: true });
      if (!reqs[0]?.done_at) throw new Error("request not marked done");
    });
  }
  await storeCtx.close();
  page = mainPage;
}

await browser.close();
const failed = results.filter((r) => !r.ok);
fs.writeFileSync(path.join(OUT, "results.json"), JSON.stringify({ email: EMAIL, results }, null, 2));
console.log(`\n${results.length - failed.length} of ${results.length} steps passed. Screenshots: ${OUT}`);
process.exit(failed.length ? 1 : 0);

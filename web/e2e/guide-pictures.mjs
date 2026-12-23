// Makes the pictures for the lessons (src/config/lessons.ts): real screens of a demo business, with
// the thing to tap circled. Run with: bash e2e/run-local.sh pictures
import { createRequire } from "node:module";
import path from "node:path";
const need = createRequire(import.meta.url);
const { chromium, devices } = need("playwright");
const sharp = need("sharp");

const BASE = process.env.APP_URL || "http://localhost:3000";
const OUT = path.resolve("public/guide");
const WIDTH = 390, HEIGHT = 380;

const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const ctx = await browser.newContext({ ...devices["iPhone 13"], viewport: { width: WIDTH, height: 720 }, deviceScaleFactor: 2, timezoneId: "America/New_York", locale: "es-US" });
const page = await ctx.newPage();
await page.goto(`${BASE}/demo?negocio=L%C3%B3pez%20Painting&dueno=Luis`, { waitUntil: "networkidle" });
await page.waitForURL(/\/home/);

/** Every accepted estimate in the demo is invoiced already, so one is accepted for its picture and put back. */
async function answer(estimatePath, status) {
  const url = `${process.env.SUPABASE_URL}/rest/v1/estimates?id=eq.${estimatePath.split("/").pop()}`;
  const key = process.env.SUPABASE_SECRET_KEY;
  const res = await fetch(url, {
    method: "PATCH", headers: { apikey: key, Authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ status, responded_at: status === "accepted" ? new Date().toISOString() : null, responder_name: status === "accepted" ? "Emily Park" : "" }),
  });
  if (!res.ok) throw new Error(`could not change the estimate: ${res.status} ${await res.text()}`);
}

let words;
/** Opens a screen, circles one thing on it and saves the part of the screen around it. */
async function picture(name, url, find) {
  if (url) await page.goto(url.startsWith("http") ? url : BASE + url, { waitUntil: "networkidle" });
  // The demo's own banner and the developer badge aren't part of the app.
  await page.addStyleTag({ content: "nextjs-portal, [data-guide-hide], [data-testid=home-learn], [data-testid=unfinished-estimates] { display: none !important }" });
  await page.evaluate(() => {
    for (const f of document.querySelectorAll('form[action="/auth/signout"]')) f.parentElement?.setAttribute("data-guide-hide", "");
  });
  const el = find?.(page).first();
  if (el) {
    await el.waitFor();
    await el.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(200);
  }
  const box = el ? await el.boundingBox() : null;
  if (box) {
    await page.evaluate((b) => {
      document.getElementById("guide-ring")?.remove();
      const r = document.createElement("div");
      r.id = "guide-ring";
      const pad = 5, left = Math.max(3, b.x - pad), right = Math.min(innerWidth - 3, b.x + b.width + pad);
      const top = Math.max(3, b.y - pad), bottom = Math.min(innerHeight - 3, b.y + b.height + pad);
      r.style.cssText = `position:fixed;z-index:9999;left:${left}px;top:${top}px;width:${right - left}px;height:${bottom - top}px;border:5px solid #f59e0b;border-radius:18px;box-shadow:0 0 0 2000px rgba(23,33,29,.28);pointer-events:none`;
      document.body.append(r);
    }, box);
  }
  const middle = box ? box.y + box.height / 2 : 0;
  const y = Math.max(0, Math.min(720 - HEIGHT, middle - HEIGHT / 2));
  const shot = await page.screenshot({ clip: { x: 0, y, width: WIDTH, height: HEIGHT } });
  await sharp(shot).webp({ quality: 78 }).toFile(path.join(OUT, `${name}-${words.lang}.webp`));
  await page.evaluate(() => document.getElementById("guide-ring")?.remove());
  console.log(`${name}-${words.lang}`);
}
const button = (name) => (p) => p.getByRole("button", { name });
const tab = (href) => (p) => p.locator(`nav.fixed a[href="${href}"]`);

for (words of [
  { lang: "es", talk: /Hablar/, build: /Armar estimado/, save: /^Guardar$/, job: "Pintar la sala, 12 por 14 pies, dos manos. Mover muebles, 150 dólares.", invoice: /Crear factura/ },
  { lang: "en", talk: /Talk/, build: /Build estimate/, save: /^Save$/, job: "Paint the living room, 12 by 14 feet, two coats. Move furniture, 150 dollars.", invoice: /Create invoice/ },
]) {
  await ctx.addCookies([{ name: "lang", value: words.lang, url: BASE }]);
  const href = async (url, css, test = () => true) => {
    await page.goto(BASE + url, { waitUntil: "networkidle" });
    const all = await page.locator(css).evaluateAll((els) => els.map((e) => [e.getAttribute("href"), e.innerText]));
    const hit = all.find(([h, text]) => /[0-9a-f-]{36}/.test(h) && test(text));
    if (!hit) throw new Error(`nothing to open on ${url}`);
    return hit[0];
  };

  await page.goto(`${BASE}/customers`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await picture("customer-1", "/home", tab("/customers"));
  await picture("customer-2", "/customers", (p) => p.locator('main a[href="/customers/new"]:visible'));
  await picture("customer-3", "/customers/new", (p) => p.getByTestId("voice-customer").getByRole("button", { name: words.talk }));
  await page.fill("#name", "Luis López");
  await page.fill("#phone", "(914) 555-0187");
  await picture("customer-4", "", button(words.save));

  await picture("estimate-1", "/home", (p) => p.locator('main a[href="/estimates/new"]:visible'));
  await page.goto(`${BASE}/estimates/new`, { waitUntil: "networkidle" });
  await page.selectOption("#customer_id", { index: 1 });
  await picture("estimate-2", "", (p) => p.locator("#customer_id"));
  await picture("estimate-3", "", (p) => p.locator("main").getByRole("button", { name: words.talk }));
  await page.fill("#ai-text", words.job);
  await picture("estimate-4", "", button(words.build));
  const waiting = await href("/estimates", 'main a[href^="/estimates/"]:visible', (text) => /Emily/.test(text) && /Enviado|Sent/i.test(text));
  await picture("estimate-5", `${waiting}/edit`, button(words.save));

  await picture("send-1", "/estimates", (p) => p.locator(`main a[href="${waiting}"]:visible`));
  await picture("send-2", waiting, (p) => p.locator("main .bg-\\[\\#25d366\\]:visible"));
  // The customer's page, without the owner's bar on top of it.
  const link = (await page.locator('main a[href*="/e/"]').first().getAttribute("href")).replace("?vista=1", "");
  await picture("send-3", link, null);

  await answer(waiting, "accepted");
  await picture("paid-1", waiting, button(words.invoice));
  await answer(waiting, "sent");
  const open = await (async () => {
    await page.goto(`${BASE}/money`, { waitUntil: "networkidle" });
    const all = await page.locator('main a[href^="/invoices/"]').evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    for (const h of new Set(all)) {
      await page.goto(BASE + h, { waitUntil: "networkidle" });
      if (await page.locator("#method").count()) return h;
    }
    throw new Error("no unpaid invoice in the demo");
  })();
  await picture("paid-2", open, (p) => p.locator("main .bg-\\[\\#25d366\\]:visible"));
  await picture("paid-3", open, (p) => p.locator("details:has(#method) summary"));

  await picture("messages-1", "/home", tab("/messages"));
  const chat = await href("/messages", 'a[href^="/messages/"]:visible');
  await picture("messages-2", chat, (p) => p.getByTestId("chat-talk"));
  await picture("messages-3", chat, (p) => p.getByTestId("chat-hear"));
}
await browser.close();

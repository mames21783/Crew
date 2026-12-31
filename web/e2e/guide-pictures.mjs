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

/** Changes the demo's data behind the scenes, for a screen the demo doesn't have by itself. */
async function db(method, query, body) {
  const key = process.env.SUPABASE_SECRET_KEY;
  const res = await fetch(`${process.env.SUPABASE_URL}/rest/v1/${query}`, {
    method, headers: { apikey: key, Authorization: `Bearer ${key}`, "content-type": "application/json", Prefer: "return=representation" },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${query.split("?")[0]}: ${res.status} ${await res.text()}`);
  return res.json();
}
const idOf = (path) => path.split("/").pop();
/** Every accepted estimate in the demo is invoiced already, so one is accepted for its picture and put back. */
const answer = (path, status) => db("PATCH", `estimates?id=eq.${idOf(path)}`, {
  status, responded_at: status === "accepted" ? new Date().toISOString() : null, responder_name: status === "accepted" ? "Emily Park" : "",
});

let words;
/** Opens a screen, circles one thing on it and saves the part of the screen around it. */
const missed = [];
async function picture(...args) {
  await take(...args).catch((e) => { missed.push(`${args[0]}-${words.lang}: ${e.message.slice(0, 300)}`); });
}
async function take(name, url, find) {
  if (url) await page.goto(url.startsWith("http") ? url : BASE + url, { waitUntil: "networkidle" });
  // The demo's own banner and the developer badge aren't part of the app.
  await page.addStyleTag({ content: "nextjs-portal, [data-guide-hide], [data-testid=home-learn], [data-testid=unfinished-estimates], [data-testid=reminder-next] { display: none !important }" });
  await page.evaluate(() => {
    for (const f of document.querySelectorAll('form[action="/auth/signout"]')) f.parentElement?.setAttribute("data-guide-hide", "");
  });
  const el = find?.(page).first();
  if (el) {
    await el.waitFor({ timeout: 10_000 });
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
  { lang: "es", talk: /Hablar/, build: /Armar estimado/, save: /^Guardar$/, job: "Pintar la sala, 12 por 14 pies, dos manos. Mover muebles, 150 dólares.", invoice: /Crear factura/,
    change: "Pintar también el techo del pasillo.", create: /Crear y enviar para firmar/, photo: /Tomar foto/, jobPhotos: /Fotos de antes y después/, connect: /Conectar mi banco/, snap: /Tomar foto del recibo/,
    addCrew: /Agregar al equipo/, invite: /Darle la app/, payroll: /Bajar horas/, start: /Empezar/, callNow: /Llamar con traductor/ },
  { lang: "en", talk: /Talk/, build: /Build estimate/, save: /^Save$/, job: "Paint the living room, 12 by 14 feet, two coats. Move furniture, 150 dollars.", invoice: /Create invoice/,
    change: "Paint the hallway ceiling too.", create: /Create and send to sign/, photo: /Take photo/, jobPhotos: /Before and after photos/, connect: /Connect my bank/, snap: /Snap the receipt/,
    addCrew: /Add to team/, invite: /Give them the app/, payroll: /Download hours/, start: /Start/, callNow: /Call with translator/ },
]) {
  await ctx.addCookies([{ name: "lang", value: words.lang, url: BASE }]);
  const href = async (url, css, test = () => true) => {
    await page.goto(BASE + url, { waitUntil: "networkidle" });
    const all = await page.locator(css).evaluateAll((els) => els.map((e) => [e.getAttribute("href"), e.innerText]));
    const hit = all.find(([h, text]) => /[0-9a-f-]{36}/.test(h) && test(text));
    if (!hit) throw new Error(`nothing to open on ${url}`);
    return hit[0];
  };
  /** The first of a list's pages that shows something (only some jobs have a crew, only some customers need a translator). */
  const firstWith = async (url, css, open, test) => {
    await page.goto(BASE + url, { waitUntil: "networkidle" });
    const all = await page.locator(css).evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    for (const h of new Set(all.filter((x) => /[0-9a-f-]{36}$/.test(x)))) {
      await page.goto(BASE + open(h), { waitUntil: "networkidle" });
      if (await page.locator(test).count()) return h;
    }
    throw new Error(`nothing with ${test} on ${url}`);
  };
  const callable = () => firstWith("/customers", 'main a[href^="/customers/"]', (h) => `/call?customer=${h.split("/").pop()}`, '[data-testid="call-one-phone"]');
  const jobWithCrew = () => firstWith("/schedule", 'main a[href^="/schedule/"]', (h) => h, '[data-testid="job-notify-crew"]');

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

  // Extra work, contracts and photos.
  const [{ business_id: business }] = await db("GET", `estimates?id=eq.${idOf(waiting)}&select=business_id`);
  await answer(waiting, "accepted");
  await picture("change-1", waiting, (p) => p.locator('main a[href^="/documents/new?kind=change_order"]:visible'));
  await page.locator('main a[href^="/documents/new?kind=change_order"]:visible').first().click();
  await page.waitForURL(/\/documents\/new/);
  await page.fill("#body", words.change);
  await page.fill("#amount", "180");
  await picture("change-2", "", button(words.create));
  await button(words.create)(page).click();
  await page.waitForURL(/\/documents\/[0-9a-f-]{36}/);
  await picture("change-3", "", (p) => p.locator("main .bg-\\[\\#25d366\\]:visible"));
  await db("DELETE", `customer_documents?estimate_id=eq.${idOf(waiting)}`);
  await answer(waiting, "sent");
  const customer = await callable();
  // A contract is written in the customer's language: here, the one of the lesson.
  const same = await firstWith("/customers", 'main a[href^="/customers/"]', (h) => `/call?customer=${idOf(h)}`, 'main:not(:has([data-testid="call-one-phone"]))');
  await picture("contract-1", same, (p) => p.locator('main a[href^="/documents/new?kind=agreement"]:visible'));
  await picture("contract-2", `/documents/new?kind=agreement&customer=${idOf(same)}`, button(words.create));
  await picture("photos-1", waiting, (p) => p.getByTestId("estimate-photos").getByRole("button", { name: words.photo }));
  // The agenda's jobs that have a crew to tell.
  const job = await jobWithCrew();
  await picture("photos-2", job, (p) => p.locator("section").filter({ has: p.getByRole("heading", { name: words.jobPhotos }) }).locator("button, label").filter({ hasText: words.photo }));

  // Money.
  await picture("cards-1", "/home", tab("/money"));
  const [bank] = await db("DELETE", `business_payments?business_id=eq.${business}`);
  await picture("cards-2", "/money", button(words.connect));
  await db("POST", "business_payments", bank);
  await picture("receipt-1", "/money", (p) => p.getByTestId("money-expenses"));
  await picture("receipt-2", "/expenses", (p) => p.locator('main a[href="/expenses/new"]:visible'));
  await picture("receipt-3", "/expenses/new", (p) => p.locator("main label, main button").filter({ hasText: words.snap }));
  await picture("report-1", "/money", (p) => p.locator('main a[href="/report"]:visible'));
  await picture("report-2", "/report", (p) => p.locator('main a[href^="/report?p="]:visible').first().locator(".."));

  // Jobs and crew.
  await picture("schedule-1", "/home", tab("/schedule"));
  await picture("schedule-2", "/schedule", (p) => p.getByTestId("schedule-add"));
  await picture("schedule-3", "/schedule/new", button(words.save));
  await picture("schedule-4", job, (p) => p.getByTestId("job-notify-crew"));
  await picture("crew-1", "/schedule", (p) => p.locator('[data-testid="crew-tabs"] a[href="/team"]'));
  await picture("crew-2", "/team", button(words.addCrew));
  // The demo's plan is for one person, so nobody else could get the app.
  await db("PATCH", `subscriptions?business_id=eq.${business}`, { plan: "empresa" });
  await picture("crew-3", "/team", button(words.invite));
  await picture("hours-1", "/schedule", (p) => p.locator('[data-testid="crew-tabs"] a[href="/hours"]'));
  await picture("hours-2", "/hours", (p) => p.getByTestId("add-shift").getByRole("button", { name: words.save }));
  await picture("hours-3", "/hours", (p) => p.locator("main a, main button").filter({ hasText: words.payroll }));

  // Talking with customers.
  await picture("translator-1", "/home", (p) => p.getByTestId("home-translator"));
  await picture("translator-2", "/translator", button(words.start));
  await picture("call-1", customer, (p) => p.getByTestId("translated-call"));
  await picture("call-2", `/call?customer=${customer.split("/").pop()}`, button(words.callNow));

  // The business.
  await picture("brand-1", "/settings", (p) => p.getByTestId("settings-business").locator("summary"));
  await picture("brand-2", "/settings?open=business", (p) => p.locator("form:has(#owner_name)").getByRole("button", { name: words.save }));
  await picture("brand-3", "/settings?open=business", (p) => p.locator('main section:has([data-testid="logo-input"]) button'));
  await picture("prices-1", "/settings?open=business", (p) => p.locator('main a[href="/settings/prices"]:visible'));
  await picture("prices-2", "/settings/prices", (p) => p.locator("main button.btn-primary:visible"));
  await picture("reminders-1", "/settings?open=customers", (p) => p.getByTestId("settings-reminders"));
  await picture("reminders-2", "/settings/reminders", (p) => p.getByTestId("reminder-settings").locator("label"));
  await picture("reminders-3", "", (p) => p.getByTestId("reminder-settings").getByRole("button", { name: words.save }));
  await picture("papers-1", "/settings?open=team", (p) => p.getByTestId("settings-papers"));
  await picture("papers-2", "/papers", (p) => p.getByTestId("paper-add"));
}
await browser.close();
if (missed.length) { console.error(`No picture for:\n${missed.join("\n")}`); process.exit(1); }

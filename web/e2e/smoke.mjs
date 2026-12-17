// Clicks through every main owner screen against the TEST database and fails
// on any page that doesn't load. Never point this at the live database.
//
//   Needs: TEST_SUPABASE_URL, TEST_SUPABASE_PUBLISHABLE_KEY, TEST_SUPABASE_SECRET_KEY
//   Run:   bash e2e/run-smoke.sh   (builds the app against the test database, starts it, runs this)
//
// Screenshots of each screen (phone size) go to e2e/screens/.
import { createRequire } from "node:module";
import { createClient } from "@supabase/supabase-js";
import { mkdirSync } from "node:fs";

// Playwright is installed on the machine, not in package.json.
const { chromium, devices } = createRequire(import.meta.url)("playwright");

const BASE = process.env.SMOKE_BASE_URL ?? "http://localhost:3100";
const url = process.env.TEST_SUPABASE_URL;
const secret = process.env.TEST_SUPABASE_SECRET_KEY;
if (!url || !secret) throw new Error("TEST_SUPABASE_URL and TEST_SUPABASE_SECRET_KEY are needed");
if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_URL !== url) {
  throw new Error("The app is not pointed at the test database. Stopping.");
}

const EMAIL = "smoke-owner@cuadrix.test";
const admin = createClient(url, secret, { auth: { persistSession: false } });
const SHOTS = new URL("./screens/", import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const days = (n) => new Date(Date.now() - n * 86400000).toISOString();
const failures = [];

async function signInLink() {
  const { error: createError } = await admin.auth.admin.createUser({ email: EMAIL, email_confirm: true });
  if (createError && !/already/i.test(createError.message)) throw createError;
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: EMAIL });
  if (error) throw error;
  return `${BASE}/auth/callback?token_hash=${data.properties.hashed_token}&type=magiclink`;
}

/** Fake customers, estimates and invoices so every screen has something on it. */
async function seed(businessId) {
  const one = async (q) => { const { data, error } = await q; if (error) throw error; return data; };
  await one(admin.from("invoices").delete().eq("business_id", businessId));
  await one(admin.from("estimates").delete().eq("business_id", businessId));
  await one(admin.from("customers").delete().eq("business_id", businessId));
  const [maria, john] = await one(admin.from("customers").insert([
    { business_id: businessId, name: "María Prueba", phone: "9145550101", address: "1 Main St, Yonkers NY 10701", language: "es", source: "referral" },
    { business_id: businessId, name: "John Test", phone: "9145550102", email: "john@example.com", language: "en", source: "facebook" },
  ]).select("id"));
  const est = (customer_id, status, total, sentDaysAgo, extra = {}) => ({
    business_id: businessId, customer_id, title: "Cerca de madera", status,
    subtotal_cents: total, total_cents: total, sent_at: sentDaysAgo == null ? null : days(sentDaysAgo), ...extra,
  });
  const [waiting, , won] = await one(admin.from("estimates").insert([
    est(maria.id, "sent", 480000, 5, { viewed_at: days(2) }),
    est(john.id, "sent", 125000, 4),
    est(maria.id, "accepted", 920000, 10, { responded_at: days(8), responder_name: "María" }),
    est(john.id, "draft", 50000, null),
  ]).select("id, public_token"));
  const [paid, open] = await one(admin.from("invoices").insert([
    { business_id: businessId, customer_id: maria.id, estimate_id: won.id, title: "Cerca", subtotal_cents: 850000, tax_cents: 70000, tax_percent: 8.375, total_cents: 920000, status: "paid", sent_at: days(7), paid_at: days(1), paid_method: "zelle" },
    { business_id: businessId, customer_id: john.id, title: "Pintura", subtotal_cents: 60000, total_cents: 60000, status: "open", sent_at: days(9) },
  ]).select("id, public_token"));
  return { maria, john, waiting, paid, open };
}

async function check(page, path, name) {
  const res = await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  const text = await page.locator("body").innerText();
  const broken = (res && res.status() >= 500) || /couldn.t load|Application error|server error/i.test(text);
  await page.screenshot({ path: `${SHOTS}${name}.png`, fullPage: true });
  console.log(`${broken ? "✗" : "✓"} ${path}`);
  if (broken) failures.push(`${path}: ${text.slice(0, 200).replace(/\s+/g, " ")}`);
  return text;
}

const browser = await chromium.launch();
const context = await browser.newContext({ ...devices["iPhone 13"] });
const page = await context.newPage();
page.on("pageerror", (e) => failures.push(`browser error on ${page.url()}: ${e.message}`));

// Sign in (the same link style the sign-in email uses) and set up the business if needed.
await page.goto(await signInLink());
if (page.url().includes("/onboarding")) {
  await page.fill('input[name="name"]', "Prueba Smoke LLC");
  await page.fill('input[name="owner_name"]', "Smoke Tester");
  await Promise.all([page.waitForURL("**/home"), page.click('button[type="submit"], button:has-text("Guardar")')]);
}
if (!page.url().includes("/home")) failures.push(`sign-in ended on ${page.url()}`);
const { data: users } = await admin.auth.admin.listUsers();
const userId = users.users.find((u) => u.email === EMAIL).id;
const { data: member, error: memberError } = await admin.from("business_members").select("business_id").eq("user_id", userId).single();
if (memberError) throw memberError;
const businessId = member.business_id;
const d = await seed(businessId);

for (const lang of ["es", "en"]) {
  await context.addCookies([{ name: "lang", value: lang, url: BASE }]);
  const s = (n) => `${lang}-${n}`;
  await check(page, "/home", s("home"));
  await check(page, "/today", s("today"));
  await check(page, "/customers", s("customers"));
  await check(page, "/customers/new", s("customer-new"));
  await check(page, `/customers/${d.maria.id}`, s("customer"));
  await check(page, `/customers/${d.maria.id}/edit`, s("customer-edit"));
  await check(page, "/estimates", s("estimates"));
  await check(page, "/estimates/new", s("estimate-new"));
  await check(page, `/estimates/${d.waiting.id}`, s("estimate"));
  await check(page, `/estimates/${d.waiting.id}/edit`, s("estimate-edit"));
  await check(page, "/money", s("money"));
  await check(page, `/invoices/${d.paid.id}`, s("invoice-paid"));
  await check(page, `/invoices/${d.open.id}`, s("invoice-open"));
  for (const p of ["month", "last_month", "year"]) await check(page, `/report?p=${p}`, s(`report-${p}`));
  await check(page, "/plan", s("plan"));
  await check(page, "/settings", s("settings"));
  await check(page, "/settings/prices", s("prices"));
  await check(page, "/help", s("help"));
  await check(page, "/privacy", s("privacy"));
}

// What the customer sees
await check(page, `/e/${d.waiting.public_token}`, "customer-estimate");
await check(page, `/i/${d.open.public_token}`, "customer-invoice");

// A few taps: add a note, then hide a follow-up with "Listo"
await page.goto(`${BASE}/customers/${d.maria.id}`);
await page.fill('input[placeholder]', "Llamó, quiere empezar en marzo");
await page.getByRole("button", { name: /agregar nota|add note/i }).click();
await page.getByText("Llamó, quiere empezar en marzo").waitFor({ timeout: 10000 }).catch(() => failures.push("note did not show up after saving"));
await page.goto(`${BASE}/today`);
const before = await page.getByRole("button", { name: /^(listo|done)$/i }).count();
if (before > 0) {
  await page.getByRole("button", { name: /^(listo|done)$/i }).first().click();
  await page.waitForTimeout(2000);
  await page.reload();
  const after = await page.getByRole("button", { name: /^(listo|done)$/i }).count();
  if (after !== before - 1) failures.push(`"Listo" didn't hide the follow-up (${before} → ${after})`);
} else failures.push("Para hoy showed nothing, but the test data has 3 follow-ups due");

await browser.close();
if (failures.length) {
  console.error(`\n${failures.length} problem(s):\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log(`\nAll screens loaded. Screenshots: ${SHOTS}`);

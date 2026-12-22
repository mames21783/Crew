# Cuadrix — clickable demo

> **The real app is being built in [`web/`](web/README.md)** (logins, database, real customers). Everything below is about the clickable demo, which stays here for showing owners.

A Spanish-first business app for Latino-owned landscaping and cleaning crews. This is a **demo**: all customers, jobs and payments are fake, and no real money moves.

**Try it on your phone:** https://mames21783.github.io/Crew/

**Painting version (for painters):** https://mames21783.github.io/Crew/?oficio=pintura — same demo with a painting company, painting jobs, deposits and painting voice examples. It keeps its own sample data, separate from the landscaping version. Add `&negocio=Business%20Name&dueno=FirstName` to show a specific owner their own business name and greeting (each name keeps its own saved data).

## What you can show an owner

0. **Home has three big actions:** Estimar, Clientes and Cobrar, like the real app. The ⭐ plan card at the bottom shows the plans (Solo $39, Cuadrilla $99, Empresa $199, everything included) and the 0.5% card fee.
1. **Inicio (Home)** — today's jobs, money owed, money collected. Tap a job to text the customer "we're on our way" (they get it in English), mark it done, and create an invoice.
2. **Estimar (Estimate)** — tap the microphone and describe the job in Spanish (or tap an example). The "AI" builds a price list in Spanish for the owner and a professional English estimate for the customer. Tap any price to change it, then text it to the customer and turn it into an invoice.
2a. **Any trade by voice:** describe any of the 29 trades ("pintar por fuera una casa de 3,000 pies cuadrados", "cerca de 150 pies con 2 puertas", "cambiar el calentador") and the demo picks the trade, reads the measurements and runs that trade's calculator. If it can't tell the trade, it opens the calculator to pick one.
2b. **Estimar → Calculadora** — pick one of the 29 trades, type the measurements (for a fence: length, panel width, gates) and get the exact materials with prices and a total. These are the real app's calculators. Tap "Usar en el estimado" to get the customer's English estimate, send it by **WhatsApp, text or email**, and tap "Simular: el cliente acepta" to show the customer approving with one tap.
3. **Mensajes (Messages)** — the owner writes in Spanish, the customer reads English, and replies come back in Spanish. Switch to **Vista del cliente** to show what the customer sees on their phone. The customer "answers" automatically a few seconds later.
4. **Cobros (Payments)** — open an unpaid invoice and either:
   - **Simulate the customer paying by card** (with "save my card" for automatic weekly charges), or
   - **Mark as paid** with cash, check, Zelle or Venmo — the customer gets an English receipt.

5. **📌 Para hoy (Home)** — who to get back to today: estimates with no answer after 3 days and invoices unpaid after 5 days. **Escribir** sends a friendly reminder (the customer reads it in English); **Listo** hides it.
6. **Customer history** — Home → Clientes → tap a customer: what they paid, what they owe, jobs won, "¿Cómo te encontró?", notes, and every estimate, invoice and payment in order.
7. **📊 Tu negocio** — Home → "Tu negocio": money collected, what you're owed, how you got paid, estimates sent/won, your close rate, average job and where customers come from. This month, last month or this year.
8. **👁️ Vista del cliente** — on an estimate or invoice, opens the page exactly as the customer sees it (English), with a working Approve or Pay button and a Back button.
9. **💰 Deposits** — after sending an estimate, ask for 25%, 33% or 50% up front; the final invoice subtracts the deposit.

Tap **ES / EN** at the top to switch the owner's screens between Spanish and English. Tap ⚙️ → **Reiniciar demo** to reset everything before showing the next owner.

## Changing the name

The brand name lives in one place: `config.js` (`brandName`). Change `"Cuadrix"` to `"Faenio"` (or anything else) and the whole app updates. The demo business name and main color are there too.

## How it works (for a developer)

- Plain HTML, CSS and JavaScript. No build step, no server, no accounts. Open `index.html` or host the folder anywhere static (GitHub Pages).
- Data is kept in the browser's local storage.
- The calculators come from the real app (`web/src/lib/packs`), bundled into `demo-packs.js`. After changing a pack, run `scripts/build-demo-packs.sh` to update the demo.
- The "AI estimate" is a keyword parser in `app.js` (`parseJob`) — stands in for a real LLM call later.
- Messages use built-in sample translations. Anything else typed is translated live with the free MyMemory API (no key, small daily limit); set `liveTranslation: false` in `config.js` to turn that off.
- Voice uses the browser's built-in speech recognition (Chrome on Android, Safari on iPhone). If it isn't available, the demo types an example for you.

import { test } from "node:test";
import assert from "node:assert/strict";
import { applyLineChanges, cleanHeard, customerReadback, customerSaid, spokenPhone, type HeardCustomer, type LineChange, type LineRow } from "./voice-forms.ts";

const heard = (more: Partial<HeardCustomer> = {}): HeardCustomer => ({ name: "", phone: "", address: "", email: "", language: "", source: "", notes: "", ...more });

test("phones are read digit by digit", () => {
  assert.equal(spokenPhone("(914) 555-0111"), "9 1 4, 5 5 5, 0 1 1 1");
  assert.equal(spokenPhone("+1 914 555 0111"), "9 1 4, 5 5 5, 0 1 1 1");
});

test("what was heard is tidied, and a broken email or unknown source is dropped", () => {
  const h = cleanHeard(heard({ name: " Ann Lee ", phone: "9145550111", email: "Ann @ Mail.com", source: "tv" }), ["facebook"]);
  assert.deepEqual([h.name, h.phone, h.email, h.source], ["Ann Lee", "(914) 555-0111", "ann@mail.com", ""]);
  assert.equal(cleanHeard(heard({ email: "ann at mail" }), []).email, "");
});

test("the readback says only what was heard, and what's missing", () => {
  const said = customerReadback(heard({ name: "Ann Lee", phone: "(914) 555-0111", language: "en" }), "", "en").join(" ");
  assert.equal(said, "Name: Ann Lee. Phone: 9 1 4, 5 5 5, 0 1 1 1. Speaks English. If that's right, tap Save. If not, tap Talk and say what to fix.");
  assert.match(customerReadback(heard({ phone: "914555" }), "", "es").join(" "), /dígitos.*Falta el nombre/);
  assert.match(customerReadback(heard({ address: "5 Oak St" }), "Ann", "en").join(" "), /tap Save/);
  assert.match(customerReadback(heard(), "Ann", "en").join(" "), /didn't catch/);
});

const row = (key: number, description: string, quantity: string, price: string): LineRow => ({ key, kind: "labor", description, description_customer: "", quantity, price });
const change = (more: Partial<LineChange>): LineChange => ({ action: "update", line: null, own_item: null, kind: null, es: null, en: null, quantity: null, unit_price_dollars: null, ...more });
let n = 100;
const o = { lang: "en" as const, customerLang: "en" as const, customItems: [{ id: "a1", pack: "painting", name: "Trim paint", unit: "gallon", kind: "material" as const, cents: 899 }], make: () => row(n++, "", "1", "") };
const rows = [row(1, "Paint walls", "2", "100.00"), row(2, "Move furniture", "1", "150.00")];

test("change a price and a quantity, take a line off", () => {
  const r = applyLineChanges(rows, [1, 2], [change({ line: 1, quantity: 3, unit_price_dollars: 120.5 }), change({ action: "remove", line: 2 })], o);
  assert.deepEqual(r.rows.map((x) => [x.description, x.quantity, x.price]), [["Paint walls", "3", "120.50"]]);
  assert.deepEqual(r.said, ["Paint walls: quantity 3, price 120 dollars and 50 cents.", "Removed Move furniture."]);
});

test("add a line: without a price it says so, and the owner's own item brings its price", () => {
  const r = applyLineChanges(rows, [1, 2], [change({ action: "add", es: "Pintar puerta", en: "Paint door" }), change({ action: "add", own_item: "a1", quantity: 2 })], o);
  assert.deepEqual(r.rows.slice(2).map((x) => [x.description, x.quantity, x.price, x.kind]), [["Paint door", "1", "", "labor"], ["Trim paint (gallon)", "2", "8.99", "material"]]);
  assert.deepEqual(r.said, ["Added Paint door.", "Paint door still needs a price.", "Added Trim paint (gallon): quantity 2, price 8 dollars and 99 cents."]);
});

test("a line that isn't there, a bad number or no real change does nothing", () => {
  const r = applyLineChanges(rows, [1, 2], [change({ line: 9, quantity: 3 }), change({ line: 1, unit_price_dollars: -5 }), change({ line: 2, quantity: 1 })], o);
  assert.deepEqual(r.rows, rows);
  assert.deepEqual(r.said, []);
});

test("lines are matched by key, even after the owner removed one meanwhile", () => {
  const r = applyLineChanges([rows[1]], [1, 2], [change({ line: 2, unit_price_dollars: 90 })], o);
  assert.equal(r.rows[0].price, "90.00");
});

test("taking off the last line leaves an empty one to write on", () => {
  const r = applyLineChanges([rows[0]], [1], [change({ action: "remove", line: 1 })], o);
  assert.equal(r.rows.length, 1);
  assert.equal(r.rows[0].description, "");
});

test("the customer is found by the name said, never guessed between two", () => {
  const list = [{ name: "Ana López" }, { name: "Ana López Ruiz" }, { name: "John Smith" }, { name: "Mary Smith" }];
  assert.equal(customerSaid("es para John", list)?.name, "John Smith");
  assert.equal(customerSaid("Ana Lopez.", list)?.name, "Ana López");
  assert.equal(customerSaid("Smith", list), null);
  assert.equal(customerSaid("Pedro", list), null);
});

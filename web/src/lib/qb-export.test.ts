// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { customersCsv, expensesCsv, invoicesCsv, paymentsCsv, qbDate, yearRange } from "./qb-export.ts";

const inv = (o: Partial<Parameters<typeof invoicesCsv>[0][number]>) => ({
  number: 1, customer: "Jane Smith", title: "Interior painting", kind: "full" as const, created_at: "2026-03-01T15:00:00Z", sent_at: null,
  total_cents: 108875, tax_cents: 8875, status: "open", paid_at: null, paid_method: null, stripe_fee_cents: null, platform_fee_cents: 0, ...o,
});

test("dates are US format in New York time", () => {
  assert.equal(qbDate("2026-03-01T15:00:00Z"), "03/01/2026");
  assert.equal(qbDate("2027-01-01T03:00:00Z"), "12/31/2026"); // 10 PM in New York
  assert.equal(qbDate("2026-07-04"), "07/04/2026");
  assert.equal(qbDate(null), "");
});

test("invoices: one line each, amount before tax, void left out", () => {
  const csv = invoicesCsv([inv({}), inv({ number: 2, kind: "deposit", total_cents: 50000, tax_cents: 0, sent_at: "2026-03-05T14:00:00Z" }), inv({ number: 3, status: "void" })]);
  const lines = csv.trim().split("\r\n");
  assert.equal(lines[0], "Invoice no,Customer,Invoice date,Due date,Item(Product/Service),Item description,Item amount,Sales tax,Total,Status");
  assert.equal(lines[1], "1,Jane Smith,03/01/2026,03/01/2026,Services,Interior painting,1000.00,88.75,1088.75,open");
  assert.equal(lines[2], "2,Jane Smith,03/05/2026,03/05/2026,Services,Deposit: Interior painting,500.00,0.00,500.00,open");
  assert.equal(lines.length, 3);
});

test("payments: paid only, oldest first, fees shown", () => {
  const csv = paymentsCsv([
    inv({ number: 4, status: "paid", paid_at: "2026-05-02T16:00:00Z", paid_method: "card", stripe_fee_cents: 3187, platform_fee_cents: 544 }),
    inv({ number: 5, status: "paid", paid_at: "2026-04-01T16:00:00Z", paid_method: "zelle" }),
    inv({ number: 6 }),
  ]);
  const lines = csv.trim().split("\r\n");
  assert.equal(lines[1], "04/01/2026,Jane Smith,5,1088.75,Zelle,0.00,0.00,No (recorded)");
  assert.equal(lines[2], "05/02/2026,Jane Smith,4,1088.75,Card,31.87,5.44,Yes");
});

test("expenses in bank-upload shape, spending negative", () => {
  const csv = expensesCsv([{ spent_on: "2026-06-10", vendor: "Home Depot", category: "materials", amount_cents: 18743, note: "", job: "Sala" }]);
  assert.equal(csv.trim().split("\r\n")[1], "06/10/2026,Home Depot,-187.43,Supplies & Materials,Sala");
});

test("customers, and nothing a spreadsheet would run", () => {
  const csv = customersCsv([{ name: "=HYPERLINK(1)", email: "a@b.c", phone: "(914) 555-0101", address: "12 Main St, White Plains", created_at: "2026-02-01T12:00:00Z" }]);
  assert.equal(csv.trim().split("\r\n")[1], `"'=HYPERLINK(1)",a@b.c,(914) 555-0101,"12 Main St, White Plains",,02/01/2026`);
});

test("year range in New York time", () => {
  assert.deepEqual(yearRange(2026), { from: "2026-01-01T05:00:00.000Z", to: "2027-01-01T05:00:00.000Z", fromDay: "2026-01-01", toDay: "2026-12-31" });
});

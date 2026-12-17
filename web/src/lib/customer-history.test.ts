// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { customerHistory, customerTotals } from "./customer-history.ts";

const est = { id: "e1", number: 3, title: "Cerca", status: "accepted", total_cents: 500_000, sent_at: "2027-01-02T10:00:00Z", responded_at: "2027-01-04T10:00:00Z", created_at: "2027-01-01T10:00:00Z" };
const inv = { id: "i1", number: 1, title: "Cerca", status: "paid", total_cents: 500_000, sent_at: "2027-01-05T10:00:00Z", paid_at: "2027-01-06T10:00:00Z", paid_method: "zelle", created_at: "2027-01-05T09:00:00Z" };
const note = { id: "n1", body: "Quiere empezar en marzo", created_at: "2027-01-03T10:00:00Z" };

test("history is newest first and covers every step", () => {
  const types = customerHistory([est], [inv], [note]).map((e) => e.type);
  assert.deepEqual(types, ["paid", "invoice", "estimate_accepted", "note", "estimate_sent"]);
});

test("a draft shows once, as a draft", () => {
  const types = customerHistory([{ ...est, status: "draft", sent_at: null, responded_at: null }], [], []).map((e) => e.type);
  assert.deepEqual(types, ["estimate_draft"]);
});

test("totals: paid, owed and jobs won", () => {
  const totals = customerTotals(
    [est, { status: "sent" }, { status: "accepted" }],
    [inv, { status: "open", total_cents: 20_000 }, { status: "void", total_cents: 99 }],
  );
  assert.deepEqual(totals, { paid: 500_000, owed: 20_000, jobs: 2 });
});

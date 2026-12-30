// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { customerNote, estimateSteps } from "./estimate-steps.ts";

const inv = (kind: string, status: string) => ({ kind, status });
const next = (...a: Parameters<typeof estimateSteps>) => estimateSteps(...a).next;

test("each step leads to the next one", () => {
  assert.equal(next("draft", 1000, [], []), "send");
  assert.equal(next("sent", 1000, [], []), "waitAnswer");
  assert.equal(next("accepted", 1000, [], []), "bill");
  assert.equal(next("accepted", 1000, [inv("deposit", "open")], []), "waitPayment");
  assert.equal(next("accepted", 1000, [inv("deposit", "paid")], []), "schedule");
  assert.equal(next("accepted", 1000, [inv("deposit", "paid")], [{ status: "scheduled" }]), "done");
});

test("no scheduling before the money is in", () => {
  assert.equal(next("accepted", 1000, [inv("deposit", "processing")], []), "bankOnTheWay");
  assert.equal(next("accepted", 1000, [inv("deposit", "void")], []), "bill");
  // A job put on the schedule some other way doesn't hide that the deposit is owed.
  assert.equal(next("accepted", 1000, [inv("deposit", "open")], [{ status: "scheduled" }]), "waitPayment");
});

test("billing the whole job at once also opens scheduling; a free job has nothing to pay", () => {
  assert.equal(next("accepted", 1000, [inv("full", "paid")], []), "schedule");
  assert.equal(estimateSteps("accepted", 1000, [inv("full", "open")], []).whole, true);
  assert.equal(next("accepted", 0, [], []), "schedule");
});

test("a rest still unpaid after the deposit doesn't undo the paid step", () => {
  assert.equal(next("accepted", 1000, [inv("deposit", "paid"), inv("balance", "open")], []), "schedule");
});

test("a canceled job can be scheduled again", () => {
  assert.equal(next("accepted", 1000, [inv("deposit", "paid")], [{ status: "canceled" }]), "schedule");
});

test("the customer's note matches the step", () => {
  assert.equal(customerNote(1000, [], []), "nextInvoice");
  assert.equal(customerNote(1000, [inv("deposit", "open")], []), "nextPay");
  assert.equal(customerNote(1000, [inv("deposit", "processing")], []), "nextBank");
  assert.equal(customerNote(1000, [inv("deposit", "paid")], []), "nextSchedule");
  assert.equal(customerNote(1000, [inv("deposit", "paid")], [{ status: "scheduled" }]), "nextScheduled");
  assert.equal(customerNote(1000, [inv("deposit", "paid")], [{ status: "done" }]), null);
  // The whole job billed at once can be a finished one: no promise to schedule it.
  assert.equal(customerNote(1000, [inv("full", "open")], []), "nextPayWhole");
  assert.equal(customerNote(1000, [inv("full", "paid")], []), "nextPaidWhole");
  assert.equal(customerNote(0, [], []), "nextScheduleFree");
});

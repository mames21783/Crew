import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateProblems, type EstimateToCheck } from "./estimate-check.ts";

const row = (key: number, more = {}) => ({ key, description: "Pintar", description_customer: "", quantity: "1", price: "100", ...more });
const good: EstimateToCheck = { customer_id: "c1", title: "", rows: [row(1)], discountKind: "percent", discount: "", tax: "", valid_until: "", message: "", notes: "" };
const ids = (more: Partial<EstimateToCheck>) => estimateProblems({ ...good, ...more }).map((p) => `${p.id}:${p.why}`);

test("a complete estimate has nothing missing; the job name is optional", () => assert.deepEqual(ids({}), []));

test("everything missing comes at once, in screen order", () => {
  assert.deepEqual(ids({ customer_id: "", rows: [row(1), row(2, { price: "" }), row(3, { description: " " }), row(4, { price: "abc", quantity: "0" })], tax: "45" }),
    ["customer_id:missing", "p-2:missing", "d-3:missing", "q-4:wrong", "p-4:wrong", "tax_percent:wrong"]);
});

test("empty lines are ignored, unless there is nothing else", () => {
  const empty = { description: "", price: "" };
  assert.deepEqual(ids({ rows: [row(1), row(2, empty)] }), []);
  assert.deepEqual(ids({ rows: [row(7, empty)] }), ["d-7:missing"]);
});

test("the discount limit depends on its kind", () => {
  assert.deepEqual(ids({ discount: "150" }), ["discount_value:wrong"]);
  assert.deepEqual(ids({ discount: "$1,500", discountKind: "amount" }), []);
});

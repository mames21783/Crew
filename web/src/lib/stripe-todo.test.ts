import { test } from "node:test";
import assert from "node:assert/strict";
import { friendlyTodo, friendlyTodos } from "./stripe-todo.ts";

test("ID document in plain words", () => {
  assert.equal(friendlyTodo("person.documents.primary_verification", "en"), "A photo of your ID (driver's license or passport)");
  assert.match(friendlyTodo("individual.verification.document", "es"), /identificación/);
});

test("second document is not confused with the first", () => {
  assert.match(friendlyTodo("individual.verification.additional_document", "en"), /second document/);
});

test("common fields", () => {
  assert.match(friendlyTodo("individual.ssn_last_4", "en"), /Social Security/);
  assert.match(friendlyTodo("external_account", "es"), /banco/);
  assert.match(friendlyTodo("tos_acceptance.date", "en"), /terms/);
  assert.match(friendlyTodo("business_profile.mcc", "en"), /What your business does/);
});

test("sentences from Stripe stay, unknown codes become readable, repeats removed", () => {
  assert.equal(friendlyTodo("Provide a document", "en"), "Provide a document");
  assert.equal(friendlyTodo("some_new.thing", "en"), "some new thing");
  assert.equal(friendlyTodos(["individual.dob.day", "individual.dob.month"], "en").length, 1);
});

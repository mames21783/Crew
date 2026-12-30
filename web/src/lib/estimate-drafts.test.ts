import { test } from "node:test";
import assert from "node:assert/strict";
import { conversationKey, dropDraft, estimateFromTalk, FIRST_ESTIMATE_SAVED, homeConversationKey, keepDraft, listDrafts, NOTHING_SAID, pickDraft, readDraft, savedRedirect, visitNotes, workIn, type DraftForm, type EstimateDraft } from "./estimate-drafts.ts";

function memory(full = false) {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { if (full) throw new Error("full"); m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
  };
}
const row = { key: -1, kind: "labor", description: "", description_customer: "", quantity: "1", price: "" };
const form = (over: Partial<DraftForm> = {}): DraftForm => ({
  customer_id: "", title: "", rows: [row], discountKind: "percent", discount: "", tax: "", taxTouched: false, jobZip: "",
  valid_until: "", message: "", notes: "", said: NOTHING_SAID, drafted: { title: "", message: "" }, ...over,
});
const draft = (id: string, over: Partial<EstimateDraft> = {}): EstimateDraft =>
  ({ v: 1, id, editing: false, at: 1, customerName: "", totalCents: 0, form: form(), ...over });

test("a kept estimate comes back whole, and only for its own business", () => {
  const s = memory();
  const d = draft("a", { form: form({ title: "Fence", rows: [{ ...row, description: "Paint", price: "80", extra: "kept" } as typeof row] }) });
  assert.equal(keepDraft(s, "b1", d), true);
  assert.deepEqual(readDraft(s, "b1", "a"), d);
  assert.equal(readDraft(s, "b2", "a"), null);
  assert.deepEqual(listDrafts(s, "b2"), []);
});

test("dropping one removes its conversation too and leaves the others", () => {
  const s = memory();
  keepDraft(s, "b", draft("a", { at: 1 }));
  keepDraft(s, "b", draft("c", { at: 2 }));
  s.setItem(conversationKey("b", "a"), "x");
  assert.deepEqual(listDrafts(s, "b").map((d) => d.id), ["c", "a"]);
  dropDraft(s, "b", "a");
  assert.equal(s.length, 1);
});

test("a full or broken storage never throws", () => {
  assert.equal(keepDraft(memory(true), "b", draft("a")), false);
  assert.equal(keepDraft(null, "b", draft("a")), false);
  const s = memory();
  s.setItem("cuadrix-estimate-draft:b:a", "{oops");
  assert.deepEqual(listDrafts(s, "b"), []);
});

test("picks the one asked for, else the newest for that customer, never changes to a saved one", () => {
  const all = [draft("e", { editing: true }), draft("x", { form: form({ customer_id: "1" }) }), draft("y", { form: form({ customer_id: "2" }) })];
  assert.equal(pickDraft(all, {})?.id, "x");
  assert.equal(pickDraft(all, { customerId: "2" })?.id, "y");
  assert.equal(pickDraft(all, { customerId: "3" }), null);
  assert.equal(pickDraft(all, { id: "y" })?.id, "y");
  assert.equal(pickDraft(all, { id: "gone" }), null);
});

test("picking a customer isn't work on a new estimate, but it is on a saved one", () => {
  const picked = form({ customer_id: "1", tax: "8.375", jobZip: "10601" });
  assert.equal(workIn(picked, false), workIn(form(), false));
  assert.notEqual(workIn(picked, true), workIn(form(), true));
  assert.notEqual(workIn(form({ said: { ...NOTHING_SAID, text: "paint two rooms" } }), false), workIn(form(), false));
  assert.equal(workIn(form({ rows: [row, { ...row, key: 5 }] }), false), workIn(form(), false));
});

test("only the move to the saved estimate counts as saved", () => {
  const to = (url: string) => ({ digest: `NEXT_REDIRECT;push;${url};307;` });
  const id = "3f2b8a52-0000-4000-8000-1234567890ab";
  assert.equal(savedRedirect(to(`/estimates/${id}`)), true);
  assert.equal(savedRedirect(to(`/estimates/${id}?updated=1`)), true);
  assert.equal(savedRedirect(to(FIRST_ESTIMATE_SAVED)), true);
  assert.equal(savedRedirect(to("/home")), false);
  assert.equal(savedRedirect(to("/login")), false);
  assert.equal(savedRedirect(to("/estimates")), false);
  assert.equal(savedRedirect(new Error("offline")), false);
});

test("a talk from Home becomes an unfinished estimate and leaves the translator empty", () => {
  const s = memory();
  s.setItem(homeConversationKey("b"), "talk");
  const notes = visitNotes({ asked: ["Gray room"], questions: ["How big?"] }, "Asked");
  assert.equal(notes, "Asked:\n• Gray room\n? How big?");
  const d = estimateFromTalk(s, "b", "Paint the room", notes)!;
  assert.equal(readDraft(s, "b", d.id)?.form.said.text, "Paint the room");
  assert.equal(readDraft(s, "b", d.id)?.form.notes, notes);
  assert.equal(s.getItem(conversationKey("b", d.id)), "talk");
  assert.equal(s.getItem(homeConversationKey("b")), null);
  assert.equal(estimateFromTalk(memory(true), "b", "x", ""), null);
  assert.equal(visitNotes({ asked: [], questions: [] }, "Asked"), "");
});

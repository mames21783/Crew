// Unfinished estimates, kept on this phone while the owner works on them, so a stray tap, a
// reload or the phone closing the app never loses one. They stay until the owner saves the
// estimate or throws it away. Kept free of React so it can be unit tested.

export type DraftRow = { key: number; kind: string; description: string; description_customer: string; quantity: string; price: string };

/** The voice box: the owner's words, and what the last build assumed and asked. */
export type Said = { text: string; assumptions: string[]; question: string; asked: string };
export const NOTHING_SAID: Said = { text: "", assumptions: [], question: "", asked: "" };

/** Everything the owner can fill in on the estimate screen. */
export type DraftForm<R extends DraftRow = DraftRow> = {
  customer_id: string;
  title: string;
  rows: R[];
  discountKind: "percent" | "amount";
  discount: string;
  tax: string;
  taxTouched: boolean;
  jobZip: string;
  valid_until: string;
  message: string;
  notes: string;
  /** What was said or typed in the voice box, also before "Build". */
  said: Said;
  /** The title and note the last build wrote, so building again may replace them. */
  drafted: { title: string; message: string };
};

export type EstimateDraft<R extends DraftRow = DraftRow> = {
  v: 1;
  /** The saved estimate's id when changing one; a made-up id for a new one. */
  id: string;
  /** True when it's changes to an estimate that is already saved. */
  editing: boolean;
  /** The number of the estimate being changed. */
  number?: number;
  at: number;
  customerName: string;
  totalCents: number;
  form: DraftForm<R>;
};

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

const PREFIX = "cuadrix-estimate-draft:";
const keyOf = (businessId: string, id: string) => `${PREFIX}${businessId}:${id}`;
/** Where the customer translator keeps the conversation that belongs to this estimate. */
export const conversationKey = (businessId: string, id: string) => `cuadrix-visit-conversation:${businessId}:${id}`;

export const newDraftId = () => `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** The phone's storage; null when the browser doesn't allow it. */
export function draftStore(): Store | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function parse<R extends DraftRow>(text: string | null): EstimateDraft<R> | null {
  try {
    const d = JSON.parse(text ?? "null") as EstimateDraft<R> | null;
    return d?.v === 1 && Array.isArray(d.form?.rows) ? d : null;
  } catch {
    return null;
  }
}

export const readDraft = <R extends DraftRow>(store: Store | null, businessId: string, id: string) =>
  store ? parse<R>(store.getItem(keyOf(businessId, id))) : null;

/** Where the translator opened from Home keeps its conversation, until it becomes an estimate. */
export const homeConversationKey = (businessId: string) => conversationKey(businessId, "home");

/** The translator's list as private notes; empty when the customer asked for nothing. */
export function visitNotes(s: { asked: string[]; questions: string[] }, heading: string): string {
  const list = [...s.asked.map((a) => `• ${a}`), ...s.questions.map((q) => `? ${q}`)].join("\n");
  return list && `${heading}:\n${list}`;
}

/**
 * Turns the conversation from Home into an unfinished estimate: the job goes in the voice box, the
 * list in the private notes, and the conversation goes along. Null when the phone couldn't keep it;
 * then the conversation stays where it was.
 */
export function estimateFromTalk(store: Store | null, businessId: string, job: string, notes: string): EstimateDraft | null {
  const draft: EstimateDraft = {
    v: 1, id: newDraftId(), editing: false, at: Date.now(), customerName: "", totalCents: 0,
    form: {
      customer_id: "", title: "", rows: [], discountKind: "percent", discount: "", tax: "", taxTouched: false, jobZip: "",
      valid_until: "", message: "", notes: notes.slice(0, 2000), said: { ...NOTHING_SAID, text: job.slice(0, 4000) }, drafted: { title: "", message: "" },
    },
  };
  if (!store || !keepDraft(store, businessId, draft)) return null;
  try {
    const talk = store.getItem(homeConversationKey(businessId));
    if (talk) store.setItem(conversationKey(businessId, draft.id), talk);
    store.removeItem(homeConversationKey(businessId));
    return draft;
  } catch {
    clearDraft(store, businessId, draft.id);
    return null;
  }
}

/** False when the phone couldn't keep it (storage full or turned off). */
export function keepDraft(store: Store | null, businessId: string, draft: EstimateDraft): boolean {
  try {
    if (!store) return false;
    store.setItem(keyOf(businessId, draft.id), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

/** Nothing filled in (any more): off the list. A conversation with the customer is left alone. */
export function clearDraft(store: Store | null, businessId: string, id: string) {
  try {
    store?.removeItem(keyOf(businessId, id));
  } catch {}
}

/** Saved or thrown away: nothing of it stays on the phone. */
export function dropDraft(store: Store | null, businessId: string, id: string) {
  clearDraft(store, businessId, id);
  try {
    store?.removeItem(conversationKey(businessId, id));
  } catch {}
}

/** This business's unfinished estimates, newest first. */
export function listDrafts(store: Store | null, businessId: string): EstimateDraft[] {
  const out: EstimateDraft[] = [];
  try {
    for (let i = 0; store && i < store.length; i++) {
      const key = store.key(i);
      if (!key?.startsWith(keyOf(businessId, ""))) continue;
      const draft = parse(store.getItem(key));
      if (draft) out.push(draft);
    }
  } catch {}
  return out.sort((a, b) => b.at - a.at);
}

/** The unfinished new estimate to come back to: the one asked for, or the newest (for this customer). */
export function pickDraft(drafts: EstimateDraft[], want: { id?: string; customerId?: string }): EstimateDraft | null {
  const fresh = drafts.filter((d) => !d.editing);
  if (want.id) return fresh.find((d) => d.id === want.id) ?? null;
  return fresh.find((d) => !want.customerId || d.form.customer_id === want.customerId) ?? null;
}

export const draftHref = (d: Pick<EstimateDraft, "id" | "editing">) =>
  d.editing ? `/estimates/${d.id}/edit` : `/estimates/new?draft=${encodeURIComponent(d.id)}`;

/**
 * What counts as the owner's work, as text to compare. On a new estimate, only having picked a
 * customer (and the tax and ZIP that come with it) isn't work yet.
 */
export function workIn(form: Omit<DraftForm, "drafted">, editing: boolean): string {
  const rows = form.rows
    .filter((r) => r.description.trim() || r.description_customer.trim() || r.price.trim())
    .map((r) => [r.kind, r.description.trim(), r.description_customer.trim(), r.quantity.trim(), r.price.trim()]);
  const own = [form.title, form.message, form.notes, form.valid_until, form.said.text].map((s) => s.trim());
  const discount = form.discount.trim() ? [form.discountKind, form.discount.trim()] : [];
  return JSON.stringify([rows, own, discount, editing ? [form.customer_id, form.tax.trim()] : []]);
}

/** Where saving the very first estimate goes: the first steps on Home, not the estimate's own page. */
export const FIRST_ESTIMATE_SAVED = "/home?saved=estimate";

/** True when saving worked: the app moves on to the estimate's own page or back to the first steps (not, say, to sign in). */
export function savedRedirect(error: unknown): boolean {
  const digest = (error as { digest?: unknown } | null)?.digest;
  return typeof digest === "string" && digest.startsWith("NEXT_REDIRECT;") && /^(https?:\/\/[^/]+)?\/(estimates\/[0-9a-f-]{36}(\?|$)|home\?saved=estimate$)/.test(digest.split(";").slice(2, -2).join(";"));
}

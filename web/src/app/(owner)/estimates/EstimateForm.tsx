"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import type { Dict, Lang } from "@/lib/dictionary";
import type { FormState } from "@/lib/forms";
import type { EstimateWithItems } from "@/lib/data";
import { formatMoney, parseMoney, parseQuantity, totals, typedNumber } from "@/lib/money";
import { taxForAddress, type TaxHint } from "@/lib/tax";
import type { ItemInput } from "./actions";
import { LINE_TEMPLATES, tradeLabel, type LineTemplate, type TradeKey } from "@/config/trades";
import { MATERIALS, type PriceBook, type Settings, type TakeoffLine } from "@/lib/packs";
import { Calculator, lineName } from "./Calculator";
import { customLabel, findCustom, type CustomItem } from "@/lib/custom-items";
import { AiDraft } from "./AiDraft";
import { VoiceCommand, type VoiceAnswer } from "@/components/VoiceCommand";
import { KeptSelect } from "@/components/KeptSelect";
import { Fold } from "@/components/Fold";
import { GuideMark } from "@/components/Guide";
import { MissingGuide, type MissingItem } from "@/components/MissingGuide";
import { unlockAloud } from "@/lib/aloud";
import { estimateProblems, type EstimateProblem } from "@/lib/estimate-check";
import { applyLineChanges, customerSaid } from "@/lib/voice-forms";
import { spokenMoney } from "@/lib/speakable";
import { hearEstimateChange } from "../voice-actions";
import { Conversation } from "./Conversation";
import type { ConversationSummary } from "@/lib/conversation";
import { translateEstimate } from "./ai-actions";
import type { DraftResult } from "@/lib/packs/draft";
import { clearDraft, conversationKey, draftStore, dropDraft, keepDraft, NOTHING_SAID, savedRedirect, visitNotes, workIn, type EstimateDraft } from "@/lib/estimate-drafts";
import { LeaveEstimate } from "./KeptEstimate";
import { asWholeLine, lineMath, unitOf } from "@/lib/line-units";
import { builtInLine, isEmptyRow, fromSameCalculator, placeRows, repeatedLines } from "@/lib/estimate-rows";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;
export type Row = ItemInput & { key: number; pack?: string; fromDraft?: boolean };
type CustomerOption = { id: string; name: string; language: "en" | "es"; tax?: TaxHint | null };

// Rows added on the phone get keys from this counter. The first rows use fixed
// keys (-1, -2...) instead, so the server and the phone draw the same page
// (a shared counter differs between them and breaks the labels' links).
let nextKey = 1;
const rightNow = () => Date.now();
const emptyRow = (key = nextKey++): Row => ({
  key,
  kind: "labor",
  description: "",
  description_customer: "",
  quantity: "1",
  price: "",
});

function startingRows(state: FormState, estimate?: EstimateWithItems, kept?: Row[]): Row[] {
  // Fixed keys again: the kept ones could match new rows added after a reload.
  if (kept?.length) return kept.map((r, n) => ({ ...r, key: -(n + 1) }));
  if (state.values?.$items) {
    try {
      const saved = JSON.parse(state.values.$items) as ItemInput[];
      if (saved.length) return saved.map((i, n) => ({ ...i, key: -(n + 1) }));
    } catch {}
  }
  if (estimate?.estimate_items.length) {
    return estimate.estimate_items.map((i, n) => ({
      key: -(n + 1),
      kind: i.kind,
      description: i.description,
      description_customer: i.description_customer === i.description ? "" : i.description_customer,
      quantity: String(i.quantity),
      price: (i.unit_price_cents / 100).toFixed(2),
    }));
  }
  return [emptyRow(-1)];
}

export function EstimateForm({
  t,
  lang,
  action,
  customers,
  trades,
  prices,
  settings,
  customItems = [],
  customerId,
  estimate,
  cancelHref,
  serverVoice = false,
  note,
  businessId,
  guided = false,
  draftId,
  kept,
}: {
  t: Dict;
  lang: Lang;
  action: Action;
  customers: CustomerOption[];
  /** The business's kinds of work, for the quick-add lines. */
  trades: TradeKey[];
  prices: PriceBook;
  settings: Settings;
  /** The owner's own materials and line items, from the prices screen. */
  customItems?: CustomItem[];
  customerId?: string;
  estimate?: EstimateWithItems;
  cancelHref: string;
  /** True when recordings can go to the speech-to-text service. */
  serverVoice?: boolean;
  /** Shown at the top, e.g. that the customer already has this estimate. */
  note?: string;
  businessId: string;
  /** Opened from the first steps, with the pointers on. */
  guided?: boolean;
  /** Where this estimate is kept on the phone while it isn't saved. */
  draftId?: string;
  /** What the owner had filled in before leaving without saving. */
  kept?: EstimateDraft<Row>;
}) {
  const k = kept?.form;
  // Once it's saved or thrown away, nothing may write the phone's copy again.
  const closed = useRef(false);
  const forget = () => {
    closed.current = true;
    if (draftId) dropDraft(draftStore(), businessId, draftId);
  };
  const [state, formAction, pending] = useActionState<FormState, FormData>(async (prev, data) => {
    try {
      return await action(prev, data);
    } catch (e) {
      // A saved estimate answers by moving to its own page. Anything else (no signal, signed out) keeps the copy.
      if (savedRedirect(e)) forget();
      throw e;
    }
  }, {});
  const [rows, setRows] = useState<Row[]>(() => startingRows(state, estimate, k?.rows));
  const hintFor = (id: string) => customers.find((c) => c.id === id)?.tax ?? null;
  // A new estimate starts with the sales tax for the customer's area; the owner can change it.
  const [tax, setTax] = useState(() => {
    if (k) return k.tax;
    if (state.values?.tax_percent !== undefined) return state.values.tax_percent;
    if (estimate) return estimate.tax_percent ? String(estimate.tax_percent) : "";
    const hint = hintFor(customerId ?? "");
    return hint ? String(hint.rate) : "";
  });
  const [taxTouched, setTaxTouched] = useState(k?.taxTouched ?? Boolean(estimate || state.values));
  const [discountKind, setDiscountKind] = useState<"percent" | "amount">(
    k?.discountKind ?? (state.values?.discount_kind as "percent" | "amount" | undefined) ?? estimate?.discount_kind ?? "percent",
  );
  const [discount, setDiscount] = useState(
    k?.discount ?? state.values?.discount_value ?? (estimate && estimate.discount_value ? String(estimate.discount_value) : ""),
  );
  const v: Record<string, string> = state.values ?? (k && {
    customer_id: customers.some((c) => c.id === k.customer_id) ? k.customer_id : "",
    title: k.title,
    message: k.message,
    notes: k.notes,
    valid_until: k.valid_until,
  }) ?? {
    customer_id: estimate?.customer_id ?? customerId ?? "",
    title: estimate?.title ?? "",
    message: estimate?.message ?? "",
    notes: estimate?.notes ?? "",
    valid_until: estimate?.valid_until ?? "",
  };
  const bad = state.fieldErrors ?? {};
  const [selectedCustomer, setSelectedCustomer] = useState(v.customer_id ?? "");
  const customerLang = customers.find((c) => c.id === selectedCustomer)?.language ?? "en";
  // The job's ZIP typed here, for a customer whose address has none.
  const [jobZip, setJobZip] = useState(k?.jobZip ?? "");
  const taxHint = hintFor(selectedCustomer) ?? taxForAddress(jobZip);
  const chooseCustomer = (id: string) => {
    setSelectedCustomer(id);
    setJobZip("");
    const hint = hintFor(id);
    // No ZIP for this customer: blank, never the last customer's tax.
    if (!taxTouched) setTax(hint ? String(hint.rate) : "");
  };
  const typeJobZip = (text: string) => {
    const zip = text.replace(/\D/g, "").slice(0, 5);
    setJobZip(zip);
    const hint = taxForAddress(zip);
    if (!taxTouched) setTax(hint ? String(hint.rate) : "");
    else if (hint && !tax.trim()) setTax(String(hint.rate));
  };
  const [title, setTitle] = useState(v.title ?? "");
  const [notes, setNotes] = useState(v.notes ?? "");
  const [validUntil, setValidUntil] = useState(v.valid_until ?? "");
  const [said, setSaid] = useState(k?.said ?? NOTHING_SAID);
  // Talking or building right now, or a conversation with the customer that isn't used yet.
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [talked, setTalked] = useState(false);
  const [seed, setSeed] = useState<{ text: string; n: number } | undefined>();
  // The translator's list goes in the private notes (only the owner sees them),
  // and the job description goes to the voice box to build the estimate.
  const takeConversation = (s: ConversationSummary) => {
    setSeed((old) => ({ text: s.job, n: (old?.n ?? 0) + 1 }));
    const block = visitNotes(s, t.convAsked);
    if (block) {
      setNotes((n) => (n.includes(block) ? n : (n.trim() ? `${n.trimEnd()}\n\n${block}` : block)).slice(0, 2000));
    }
    requestAnimationFrame(() => document.getElementById("ai-draft")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const [message, setMessage] = useState(v.message ?? "");
  const [translatingNow, startTranslate] = useTransition();
  const [translateNote, setTranslateNote] = useState<{ ok: boolean; text: string } | null>(null);

  const drafted = useRef(k?.drafted ?? { title: "", message: "" });
  // Building again replaces what the last build added (and lines from the same calculators),
  // so changing the description and tapping Build again doesn't list the work twice.
  const applyDraft = (d: DraftResult) => {
    setRows((all) => {
      // A price the owner already typed for a line the app can't price is kept, so they never type it twice.
      const typed = new Map(all.filter((r) => r.fromDraft && r.price.trim()).map((r) => [r.description.trim(), r.price]));
      const added: Row[] = d.rows.map((r) => ({ ...r, price: r.price || (typed.get(r.description.trim()) ?? ""), key: nextKey++, fromDraft: true }));
      const packs = new Set(d.rows.flatMap((r) => (r.pack ? [r.pack] : [])));
      const names = new Set(d.rows.filter((r) => r.pack).map((r) => r.description.trim()));
      const same = fromSameCalculator(packs, names);
      const next = placeRows(all, added, (r) => Boolean(r.fromDraft) || same(r));
      return next.length ? next : [emptyRow()];
    });
    // The last build's title and note are replaced too, unless the owner changed them.
    const last = drafted.current;
    const replaces = (now: string, before: string) => !now.trim() || now === before;
    if (replaces(title, last.title)) setTitle(d.title);
    if (replaces(message, last.message)) setMessage(d.message);
    drafted.current = { title: d.title, message: d.message };
    // The lines still waiting for a price, without the ones the owner already typed one for.
    const typedFor = new Set(latest.current.rows.filter((r) => r.fromDraft && r.price.trim()).map((r) => r.description.trim()));
    return d.rows.filter((r) => !r.price && !typedFor.has(r.description.trim())).map((r) => r.description);
  };

  // English customers: lines written only in Spanish, or a message to put in English.
  const untranslated = rows.filter((r) => r.description.trim() && !r.description_customer.trim());
  const showTranslate = customerLang === "en" && (untranslated.length > 0 || Boolean(message.trim()));
  const translate = () => {
    setTranslateNote(null);
    const targets = untranslated.map((r) => r.key);
    startTranslate(async () => {
      const res = await translateEstimate(untranslated.map((r) => r.description), message);
      if (!res.ok) {
        setTranslateNote({ ok: false, text: res.problem === "busy" ? t.aiErrBusy : t.aiErrOff });
        return;
      }
      setRows((all) => all.map((r) => {
        const i = targets.indexOf(r.key);
        return i >= 0 && res.lines[i] && !r.description_customer.trim() ? { ...r, description_customer: res.lines[i] } : r;
      }));
      if (res.message) setMessage(res.message);
      setTranslateNote({ ok: true, text: t.translateDone });
    });
  };

  // Rows already on the estimate from this calculator, so it can offer to replace them.
  const calcMatch = (packId: string, lines: TakeoffLine[]) =>
    fromSameCalculator(new Set([packId]), new Set(lines.flatMap((l) => [lineName(l.key, "es", customItems), lineName(l.key, "en", customItems)])));
  const calcAlreadyOn = (packId: string, lines: TakeoffLine[]) => rows.some(calcMatch(packId, lines));

  const addCalculated = (lines: TakeoffLine[], packId: string, replace: boolean) =>
    setRows((all) => {
      const added: Row[] = lines.map((l) => {
        const own = findCustom(l.key, customItems);
        return {
        key: nextKey++,
        kind: own ? own.kind : MATERIALS[l.key].kind,
        // The owner's own items are in their words only; "Translate" fills the English.
        ...(own
          ? { description: customLabel(own), description_customer: "" }
          : builtInLine(MATERIALS[l.key].es, MATERIALS[l.key].en, lang, customerLang)),
        quantity: String(l.quantity),
        price: (l.unit_price_cents / 100).toFixed(2),
        pack: packId,
      };
      });
      return placeRows(all, added, replace ? calcMatch(packId, lines) : () => false);
    });

  const quickAdd = (tpl: LineTemplate | CustomItem) =>
    setRows((all) => {
      const own = "id" in tpl;
      const row: Row = {
        key: nextKey++,
        kind: tpl.kind,
        ...(own
          ? { description: customLabel(tpl), description_customer: "" }
          : builtInLine(tpl.es, tpl.en, lang, customerLang)),
        quantity: "1",
        price: own ? (tpl.cents / 100).toFixed(2) : "",
      };
      const last = all[all.length - 1];
      const lastEmpty = last && !last.description.trim() && !last.price.trim() && !last.description_customer.trim();
      return lastEmpty ? [...all.slice(0, -1), row] : [...all, row];
    });

  const update = (key: number, patch: Partial<ItemInput>) =>
    setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  // Lines that are on the estimate twice (same text, quantity and price), e.g. a calculator added again.
  const repeated = new Set(repeatedLines(rows).map((i) => rows[i].key));
  const removeRepeated = () => setRows((all) => {
    const drop = new Set(repeatedLines(all).map((i) => all[i].key));
    return all.filter((r) => !drop.has(r.key));
  });

  const remove = (key: number) =>
    setRows((all) => (all.length > 1 ? all.filter((r) => r.key !== key) : [emptyRow()]));

  const priceRows = (list: Row[]) => list.map((r) => ({
    quantity: parseQuantity(r.quantity || "1") ?? 0,
    unit_price_cents: parseMoney(r.price) ?? 0,
  }));
  const toNumber = (text: string) => typedNumber(text) || 0;
  const taxNumber = (text: string) => Number(text.trim().replace(/%$/, "").replace(",", ".")) || 0;
  const priced = priceRows(rows);
  const sum = totals(priced, taxNumber(tax), { kind: discountKind, value: toNumber(discount) });

  // Everything filled in is kept on the phone as it changes, until it's saved or thrown away.
  const filled = {
    customer_id: selectedCustomer, title, rows, discountKind, discount, tax, taxTouched, jobZip,
    valid_until: validUntil, message, notes, said,
  };
  // What the last Save was missing. Each one goes away as soon as its box is right, and a line
  // the owner is still writing isn't called wrong before the next Save.
  const [flagged, setFlagged] = useState<ReadonlySet<string>>(new Set());
  const [refusals, setRefusals] = useState(0);
  const problems = estimateProblems(filled);
  const missing = problems.filter((p) => flagged.has(p.id));
  const isMissing = (id: string) => missing.some((p) => p.id === id);
  const lineError = (row: Row, field: "description" | "quantity" | "price") => isMissing(`${field[0]}-${row.key}`);
  const problemText = (p: EstimateProblem): string => {
    const at = rows.findIndex((r) => r.key === p.row);
    const name = (rows[at]?.description.trim() || rows[at]?.description_customer.trim() || `${at + 1}`).split("\n")[0];
    const line = name.length > 70 ? `${name.slice(0, 67).trimEnd()}…` : name;
    switch (p.field) {
      case "customer": return t.missCustomer;
      case "noLines": return t.needOneLine;
      case "description": return t.missWhat.replace("{n}", String(at + 1));
      case "quantity": return t.missQuantity.replace("{line}", () => line);
      case "price": return (p.why === "missing" ? t.missPrice : t.missPriceBad).replace("{line}", () => line);
      case "discount": return t.badDiscount;
      default: {
        const label = { title: t.estimateTitle, tax: t.taxPercent, validUntil: t.validUntil, message: t.messageToCustomer, notes: t.privateNotes }[p.field];
        return (p.why === "long" ? t.missLong : t.missFix).replace("{field}", () => label);
      }
    }
  };
  const toFix: MissingItem[] = missing.map((p) => ({ id: p.id, text: problemText(p), talk: !["validUntil", "message", "notes"].includes(p.field) }));
  // If the server ever refuses something the check above let through, say which boxes it means.
  const refusedNames = [...new Set(Object.keys(bad).map((k) => k.startsWith("item-")
    ? (k.endsWith("price") ? t.unitPrice : k.endsWith("quantity") ? t.quantity : t.lineDescription)
    : { customer_id: t.customer, title: t.estimateTitle, discount_value: t.discount, tax_percent: t.taxPercent, valid_until: t.validUntil, message: t.messageToCustomer, notes: t.privateNotes }[k] ?? k))].join(", ");
  const [untouched] = useState(() => workIn({
    customer_id: estimate?.customer_id ?? "", title: estimate?.title ?? "", rows: startingRows({}, estimate),
    discountKind: estimate?.discount_kind ?? "percent", discount: estimate?.discount_value ? String(estimate.discount_value) : "",
    tax: estimate?.tax_percent ? String(estimate.tax_percent) : "", taxTouched: false, jobZip: "",
    valid_until: estimate?.valid_until ?? "", message: estimate?.message ?? "", notes: estimate?.notes ?? "", said: NOTHING_SAID,
  }, Boolean(estimate)));
  const unsaved = voiceBusy || talked || workIn(filled, Boolean(estimate)) !== untouched;
  const [onPhone, setOnPhone] = useState(false);
  useEffect(() => {
    if (!draftId || closed.current) return;
    const store = draftStore();
    if (!unsaved) {
      clearDraft(store, businessId, draftId);
      return;
    }
    setOnPhone(keepDraft(store, businessId, {
      v: 1, id: draftId, editing: Boolean(estimate), number: estimate?.number, at: rightNow(),
      customerName: customers.find((c) => c.id === selectedCustomer)?.name ?? "", totalCents: sum.total, form: { ...filled, drafted: drafted.current },
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- filled is made of the values listed here
  }, [draftId, businessId, unsaved, selectedCustomer, title, rows, discountKind, discount, tax, taxTouched, jobZip, validUntil, message, notes, said]);

  // "Say what to change": the lines can change while the owner's words are being read, so use the newest ones.
  const now = { rows, title, discountKind, discount, tax, taxTouched };
  const latest = useRef(now);
  useEffect(() => {
    latest.current = now;
  });
  const [before, setBefore] = useState<typeof now | null>(null);
  const put = (e: typeof now) => {
    setRows(e.rows);
    setTitle(e.title);
    setDiscountKind(e.discountKind);
    setDiscount(e.discount);
    setTax(e.tax);
    setTaxTouched(e.taxTouched);
  };
  /** `asked`: what the app just asked for, when the words answer that; then only the answer is said back. */
  const changeBySaying = async (text: string, asked?: EstimateProblem[]): Promise<VoiceAnswer> => {
    const seen = latest.current.rows.filter((r) => !isEmptyRow(r));
    const res = await hearEstimateChange(text, {
      lines: seen.map((r) => ({ description: r.description, customer: r.description_customer, kind: r.kind, quantity: r.quantity, price: r.price })),
      title, discount: discount.trim() ? `${discount}${discountKind === "percent" ? "%" : " dollars"}` : "none", tax_percent: tax,
    }, asked?.map((p) => {
      const line = seen.findIndex((r) => r.key === p.row) + 1;
      return p.field === "noLines" ? "the work and its price, as a new line" : line ? `the ${p.field} of line ${line}` : `the ${p.field}`;
    }));
    if (!res.ok) return { ok: false, said: [res.problem === "tooShort" ? t.voiceNothing : res.problem === "busy" ? t.aiErrBusy : t.errorGeneric] };
    const c = res.change;
    const old = latest.current;
    const next = { ...old };
    const lines = applyLineChanges(old.rows, seen.map((r) => r.key), c.lines, { lang, customerLang, customItems, make: () => emptyRow() });
    const said = [...lines.said];
    if (said.length) next.rows = lines.rows;
    if (c.title?.trim() && c.title.trim() !== old.title) {
      next.title = c.title.trim().slice(0, 160);
      said.push(t.voiceNewTitle.replace("{title}", () => next.title));
    }
    if (c.discount && c.discount.value >= 0 && (c.discount.kind === "amount" || c.discount.value <= 100)) {
      const value = Math.round(c.discount.value * 100) / 100;
      next.discountKind = c.discount.kind;
      next.discount = value ? String(value) : "";
      if (value) said.push(t.voiceNewDiscount.replace("{discount}", c.discount.kind === "percent" ? `${value} ${lang === "es" ? "por ciento" : "percent"}` : spokenMoney(value * 100, lang)));
      else if (toNumber(old.discount)) said.push(t.voiceNoDiscount);
    }
    if (c.tax_percent !== null && c.tax_percent >= 0 && c.tax_percent <= 30 && c.tax_percent !== taxNumber(old.tax)) {
      next.tax = String(c.tax_percent);
      next.taxTouched = true;
      said.push(t.voiceNewTax.replace("{tax}", next.tax));
    }
    if (!said.length) return { ok: false, said: [c.unclear.trim().slice(0, 300) || t.voiceChangeUnclear] };
    setBefore(old);
    put(next);
    if (asked) return { ok: true, said: c.unclear.trim() ? [...said, c.unclear.trim().slice(0, 300)] : said };
    const total = totals(priceRows(next.rows), taxNumber(next.tax), { kind: next.discountKind, value: toNumber(next.discount) }).total;
    said.push(t.voiceNewTotal.replace("{total}", spokenMoney(total, lang)));
    if (c.unclear.trim()) said.push(c.unclear.trim().slice(0, 300));
    return { ok: true, said: [...said, t.voiceSaveNow] };
  };
  /** The owner said what was missing. */
  const answerMissing = async (text: string, item: MissingItem): Promise<VoiceAnswer> => {
    if (item.id !== "customer_id") {
      const first = missing.filter((p) => p.id === item.id);
      return changeBySaying(text, [...first, ...missing.filter((p) => p.id !== item.id && p.field !== "customer")]);
    }
    const who = customerSaid(text, customers);
    if (!who) return { ok: false, said: [t.missNoCustomer] };
    chooseCustomer(who.id);
    return { ok: true, said: [`${t.customer}: ${who.name}.`] };
  };
  const fill = (text: string, hint: TaxHint) => text.replace("{place}", hint.place).replace("{rate}", String(hint.rate));
  // What the folded part already holds, so the owner sees it without opening it.
  const noTaxYet = Boolean(selectedCustomer) && !taxHint && !tax.trim();
  const extras = [
    toNumber(discount) > 0 && `${t.discount} ${discountKind === "percent" ? `${toNumber(discount)}%` : formatMoney(Math.round(toNumber(discount) * 100), lang)}`,
    taxNumber(tax) > 0 && `${t.tax} ${taxNumber(tax)}%`,
    message.trim() && t.messageToCustomer,
    notes.trim() && t.notes,
  ].filter(Boolean);
  const kinds = [
    ["labor", t.kindLabor],
    ["material", t.kindMaterial],
    ["other", t.kindOther],
  ] as const;

  return (
    <form action={formAction} noValidate onSubmit={(e) => {
      setFlagged(new Set(problems.map((p) => p.id)));
      if (!problems.length) return setRefusals(0);
      e.preventDefault();
      unlockAloud(serverVoice);
      setRefusals((n) => n + 1);
    }} className="space-y-4 overflow-x-clip px-4 pb-6">
      {guided && <GuideMark />}
      {estimate && <input type="hidden" name="$id" value={estimate.id} />}
      {note && <p role="note" className="rounded-xl bg-amber-50 p-3 text-sm font-medium text-amber-900">{note}</p>}
      <input type="hidden" name="$items" value={JSON.stringify(rows.map((r) => ({ kind: r.kind, description: r.description, description_customer: r.description_customer, quantity: r.quantity, price: r.price })))} />

      <div>
        <label htmlFor="customer_id" className="field-label">{t.customer}</label>
        {/* Keeps the choice when the form comes back with an error. */}
        <KeptSelect id="customer_id" name="customer_id" className="field-input" value={selectedCustomer}
          required aria-invalid={isMissing("customer_id")} onChange={(e) => chooseCustomer(e.target.value)}>
          <option value="" disabled>{t.chooseCustomer}</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </KeptSelect>
        {isMissing("customer_id") && <p className="mt-1 text-sm text-red-600">{t.missCustomer}</p>}
      </div>

      {!estimate && (
        <>
          <AiDraft t={t} lang={lang} serverVoice={serverVoice} customerLang={customerLang} hasCustomer={Boolean(selectedCustomer)} trades={trades} onResult={applyDraft} seed={seed}
            start={k?.said} onChange={setSaid} onBusy={setVoiceBusy} />
          <Conversation t={t} lang={lang} serverVoice={serverVoice} customerLang={customerLang} onUse={takeConversation}
            store={draftId ? conversationKey(businessId, draftId) : undefined} keep onChange={setTalked} />
        </>
      )}

      <div>
        <label htmlFor="title" className="field-label">{t.estimateTitle}</label>
        <input id="title" name="title" className="field-input" value={title} onChange={(e) => setTitle(e.target.value)}
          placeholder={t.estimateTitlePh} maxLength={160} autoComplete="off" />
      </div>

      {/* On a new estimate it shows once there's something to change. */}
      {(before || rows.some((r) => !isEmptyRow(r))) && (
        <VoiceCommand t={t} lang={lang} serverVoice={serverVoice} title={t.voiceChangeTitle} help={t.voiceChangeHelp}
          onWords={(text) => changeBySaying(text)} testId="voice-change"
          onUndo={before && (() => {
            put(before);
            setBefore(null);
          })} />
      )}

      <fieldset className="space-y-3">
        <legend className="field-label">{t.lines}</legend>
        {repeated.size > 0 && (
          <div className="rounded-xl bg-amber-50 p-3">
            <button type="button" onClick={removeRepeated}
              className="w-full rounded-xl border border-amber-300 bg-white px-4 py-2.5 text-sm font-bold text-amber-900 active:bg-amber-100">
              {t.removeRepeated.replace("{n}", String(repeated.size))}
            </button>
          </div>
        )}
        {rows.map((row, index) => {
          const unit = unitOf(row.description);
          const many = parseQuantity(row.quantity || "1") !== 1;
          const math = lineMath(row, lang);
          const lineCents = Math.round(priced[index].quantity * priced[index].unit_price_cents);
          return (
            <div key={row.key} className={`card space-y-3 p-3 ${repeated.has(row.key) ? "border-amber-400" : ""}`}>
              {repeated.has(row.key) && <p className="text-sm font-semibold text-amber-800">{t.repeatedLine}</p>}
              <div>
                <label htmlFor={`d-${row.key}`} className="sr-only">{t.lineDescription}</label>
                <textarea id={`d-${row.key}`} rows={2} className="field-input" value={row.description}
                  placeholder={t.lineDescriptionPh} maxLength={500}
                  aria-invalid={lineError(row, "description")}
                  onChange={(e) => update(row.key, { description: e.target.value })} />
                {lineError(row, "description") && (
                  <p className="mt-1 text-sm text-red-600">{t.missWhatShort}</p>
                )}
              </div>
              <div>
                <label htmlFor={`c-${row.key}`} className="text-xs font-semibold text-gray-500">
                  {t.lineCustomerText}
                </label>
                <input id={`c-${row.key}`} className="field-input mt-1 py-2 text-sm" value={row.description_customer}
                  placeholder={t.lineCustomerTextPh} maxLength={500} autoComplete="off"
                  onChange={(e) => update(row.key, { description_customer: e.target.value })} />
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_4.5rem_6rem] items-end gap-2">
                <div>
                  <label htmlFor={`k-${row.key}`} className="text-xs font-semibold text-gray-500">&nbsp;</label>
                  <KeptSelect id={`k-${row.key}`} aria-label={t.lines} className="field-input px-2 py-2 text-sm"
                    value={row.kind}
                    onChange={(e) => update(row.key, { kind: e.target.value as ItemInput["kind"] })}>
                    {kinds.map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </KeptSelect>
                </div>
                <div>
                  <label htmlFor={`q-${row.key}`} className="text-xs font-semibold text-gray-500">{t.quantity}</label>
                  <input id={`q-${row.key}`} inputMode="decimal" className="field-input px-2 py-2 text-sm"
                    value={row.quantity} aria-invalid={lineError(row, "quantity")}
                    onChange={(e) => update(row.key, { quantity: e.target.value })} />
                </div>
                <div>
                  <label htmlFor={`p-${row.key}`} className="text-xs font-semibold text-gray-500">
                    {unit ? t.unitPricePer.replace("{unit}", () => unit) : many ? t.unitPriceEach : t.unitPrice}
                  </label>
                  <input id={`p-${row.key}`} inputMode="decimal" className="field-input px-2 py-2 text-sm"
                    value={row.price} placeholder="0.00" aria-invalid={lineError(row, "price")}
                    onChange={(e) => update(row.key, { price: e.target.value })} />
                </div>
              </div>
              {(lineError(row, "price") || lineError(row, "quantity")) && (
                <p className="text-sm text-red-600">
                  {lineError(row, "price") ? (row.price.trim() ? t.badPrice : t.needPrice) : t.badQuantity}
                </p>
              )}
              {/* Materials are counted (5 gallons); work is often one price for all of it. */}
              {many && row.kind !== "material" && (
                <button type="button" onClick={() => {
                  update(row.key, asWholeLine(row));
                  document.getElementById(`p-${row.key}`)?.focus();
                }}
                  className="min-h-11 w-full rounded-xl border border-brand/40 bg-white px-3 text-sm font-bold text-brand-dark active:bg-brand-light">
                  {t.wholeLinePrice}
                </button>
              )}
              <div className="flex items-center justify-between gap-2">
                <button type="button" onClick={() => remove(row.key)}
                  className="rounded-lg px-2 py-1 text-sm font-semibold text-red-600 active:bg-red-50">
                  {t.removeLine}
                </button>
                <span className="text-right tabular-nums">
                  {math && <span className="text-sm text-gray-500">{math} = </span>}
                  <span className="font-semibold">{formatMoney(lineCents, lang)}</span>
                </span>
              </div>
            </div>
          );
        })}
        <p className="text-xs text-gray-500">{t.lineCustomerTextHelp}</p>
        {showTranslate && (
          <div className="rounded-xl bg-brand-light/60 p-3">
            <p className="text-sm text-gray-700">{t.translateHelp}</p>
            <button type="button" onClick={translate} disabled={translatingNow}
              className="mt-2 rounded-xl border border-brand/40 bg-white px-4 py-2.5 text-sm font-bold text-brand-dark active:bg-brand-light">
              {translatingNow ? t.translating : `✨ ${t.translate}`}
            </button>
            {translateNote && (
              <p role={translateNote.ok ? "status" : "alert"}
                className={`mt-2 text-sm font-medium ${translateNote.ok ? "text-brand-dark" : "text-red-600"}`}>{translateNote.text}</p>
            )}
          </div>
        )}
        <button type="button" className="btn-secondary" onClick={() => setRows((all) => [...all, emptyRow()])}>
          + {t.addLine}
        </button>
        <Calculator t={t} lang={lang} prices={prices} settings={settings} trades={trades} customItems={customItems} onAdd={addCalculated} alreadyOn={calcAlreadyOn} />
        {(trades.length > 0 || customItems.length > 0) && (
          <Fold icon="➕" title={t.quickAdd} sub={t.quickAddSub} testId="quick-add">
            <div className="card mt-2 space-y-3">
              {trades.map((trade) => (
                <div key={trade}>
                  {trades.length > 1 && <p className="mb-1 text-xs text-gray-500">{tradeLabel(lang, trade)}</p>}
                  <div className="flex flex-wrap gap-2">
                    {LINE_TEMPLATES[trade].map((tpl) => (
                      <button key={tpl.es} type="button" onClick={() => quickAdd(tpl)}
                        className="rounded-full border border-brand/30 bg-white px-3 py-1.5 text-sm text-brand-dark active:bg-brand-light">
                        + {tpl[lang]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {customItems.length > 0 && (
                <div>
                  <p className="mb-1 text-xs text-gray-500">{t.customQuick}</p>
                  <div className="flex flex-wrap gap-2">
                    {customItems.map((item) => (
                      <button key={item.id} type="button" onClick={() => quickAdd(item)}
                        className="rounded-full border border-amber-300 bg-white px-3 py-1.5 text-sm text-amber-900 active:bg-amber-50">
                        + {customLabel(item)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Fold>
        )}
      </fieldset>

      <Fold icon="🏷️" title={t.extrasTitle} sub={noTaxYet ? t.extrasNoTax : extras.join(" · ")} warn={noTaxYet} testId="estimate-extras"
        open={["discount_value", "tax_percent", "valid_until", "message", "notes"].some((id) => isMissing(id) || id in bad)}>
        <div className="mt-2 space-y-4">
          <div>
            <label htmlFor="discount_value" className="field-label">{t.discountOptional}</label>
            <input type="hidden" name="discount_kind" value={discountKind} />
            <div className="flex gap-2">
              <input id="discount_value" name="discount_value" inputMode="decimal" className="field-input"
                value={discount} placeholder="0" aria-invalid={isMissing("discount_value")}
                onChange={(e) => setDiscount(e.target.value)} />
              <div role="group" aria-label={t.discount} className="flex shrink-0 overflow-hidden rounded-xl border border-gray-300">
                {(["percent", "amount"] as const).map((k) => (
                  <button key={k} type="button" aria-pressed={discountKind === k} onClick={() => setDiscountKind(k)}
                    className={`w-12 text-base font-bold ${discountKind === k ? "bg-brand text-white" : "bg-white text-gray-700"}`}>
                    {k === "percent" ? "%" : "$"}
                  </button>
                ))}
              </div>
            </div>
            {isMissing("discount_value") ? (
              <p className="mt-1 text-sm text-red-600">{t.badDiscount}</p>
            ) : (
              <p className="mt-1 text-xs text-gray-500">{t.discountHelp}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="tax_percent" className="field-label">{t.taxPercent}</label>
              <input id="tax_percent" name="tax_percent" inputMode="decimal" className="field-input"
                value={tax} placeholder="0" aria-invalid={isMissing("tax_percent")}
                onChange={(e) => { setTax(e.target.value); setTaxTouched(true); }} />
            </div>
            <div>
              <label htmlFor="valid_until" className="field-label">{t.validUntil}</label>
              <input id="valid_until" name="valid_until" type="date" className="field-input"
                value={validUntil} onChange={(e) => setValidUntil(e.target.value)} aria-invalid={isMissing("valid_until")} />
            </div>
          </div>
          {selectedCustomer && (
            <div className={`-mt-1 space-y-2 rounded-xl p-3 text-sm ${taxHint || tax.trim() ? "bg-gray-50 text-gray-700" : "bg-amber-50 text-amber-900"}`}>
              {!hintFor(selectedCustomer) && (
                <div>
                  <label htmlFor="job_zip" className="font-medium">{tax.trim() ? t.taxJobZip : t.taxNoAddress}</label>
                  <input id="job_zip" inputMode="numeric" autoComplete="off" className="field-input mt-2" value={jobZip}
                    placeholder={t.taxJobZip} aria-invalid={jobZip.length === 5 && !taxHint}
                    onChange={(e) => typeJobZip(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />
                  {jobZip.length === 5 && !taxHint && <p role="alert" className="mt-1 text-red-600">{t.taxZipUnknown}</p>}
                </div>
              )}
              {taxHint && (
                <>
                  <p>{fill(taxHint.complete ? t.taxHint : t.taxHintPartial, taxHint)}</p>
                  <div className="flex flex-wrap gap-2">
                    {Number(tax.replace(",", ".")) !== taxHint.rate && (
                      <button type="button" onClick={() => { setTax(String(taxHint.rate)); setTaxTouched(true); }}
                        className="rounded-full border border-brand/40 bg-white px-3 py-1.5 font-semibold text-brand-dark active:bg-brand-light">
                        {fill(t.taxUse, taxHint)}
                      </button>
                    )}
                    {tax.trim() !== "" && Number(tax.replace(",", ".")) !== 0 && (
                      <button type="button" onClick={() => { setTax("0"); setTaxTouched(true); }}
                        className="rounded-full border border-gray-300 bg-white px-3 py-1.5 font-semibold text-gray-700 active:bg-gray-100">
                        {t.taxNone}
                      </button>
                    )}
                  </div>
                  {taxHint.state === "NY" && <p className="text-xs text-gray-500">{t.taxNy}</p>}
                </>
              )}
            </div>
          )}
          <div>
            <label htmlFor="message" className="field-label">{t.messageToCustomer}</label>
            <textarea id="message" name="message" rows={2} className="field-input" value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t.messageToCustomerPh} maxLength={2000} />
          </div>
          <div>
            <label htmlFor="notes" className="field-label">{t.privateNotes}</label>
            <textarea id="notes" name="notes" rows={notes.includes("\n") ? 6 : 2} className="field-input" value={notes}
              onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
          </div>
        </div>
      </Fold>

      <dl className="card space-y-1">
        <div className="flex justify-between text-gray-600">
          <dt>{t.subtotal}</dt><dd className="tabular-nums">{formatMoney(sum.subtotal, lang)}</dd>
        </div>
        {sum.discount > 0 && (
          <div className="flex justify-between text-brand-dark">
            <dt>{t.discount}</dt><dd className="tabular-nums">−{formatMoney(sum.discount, lang)}</dd>
          </div>
        )}
        {sum.tax > 0 && (
          <div className="flex justify-between text-gray-600">
            <dt>{t.tax}</dt><dd className="tabular-nums">{formatMoney(sum.tax, lang)}</dd>
          </div>
        )}
        <div className="flex justify-between text-lg font-bold">
          <dt>{t.total}</dt><dd className="tabular-nums">{formatMoney(sum.total, lang)}</dd>
        </div>
      </dl>

      {state.error && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {state.error === "needOneLine" ? t.needOneLine : state.error === "required" ? t.missFix.replace("{field}", () => refusedNames)
            : state.error === "estimateInvoiced" ? t.estimateInvoiced : t.errorGeneric}
        </p>
      )}
      {unsaved && onPhone && <p className="text-center text-xs text-gray-500" data-testid="kept-on-phone">✓ {t.keptAuto}</p>}
      <div className="grid grid-cols-2 gap-3 pt-2">
        <LeaveEstimate t={t} on={unsaved && !pending} kept={onPhone} editing={Boolean(estimate)} cancelHref={cancelHref} onDrop={forget} />
        <button data-guide="save" className="btn-primary" disabled={pending}>{pending ? t.saving : t.save}</button>
      </div>
      <MissingGuide t={t} lang={lang} serverVoice={serverVoice} items={toFix} run={refusals} pending={pending} onWords={answerMissing} />
    </form>
  );
}

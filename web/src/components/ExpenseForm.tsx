"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import type { Dict, Lang } from "@/lib/dictionary";
import type { FormState } from "@/lib/forms";
import { dollarsToCents, EXPENSE_CATEGORIES } from "@/lib/profit";
import { CheckedForm } from "@/components/CheckedForm";
import { KeptSelect } from "@/components/KeptSelect";

type Scan = (formData: FormData) => Promise<{ ok: false } | { ok: true; path: string; vendor: string; amountDollars: string; date: string; category: string; read: boolean }>;
type Save = (prev: FormState, formData: FormData) => Promise<FormState>;

/** Shrinks a receipt photo to a readable JPEG under ~1 MB. */
async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const q of [0.82, 0.7, 0.55]) {
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
      if (blob && blob.size < 1_500_000) return blob;
    }
    throw new Error("too big");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Snap a receipt (Cuadrix reads it), check the numbers, save it on the job. */
export function ExpenseForm({ t, lang, serverVoice, scan, save, jobs, jobId, today, cancelHref }: {
  t: Dict;
  lang: Lang;
  /** Left out for the crew, whose accounts have no voice. */
  serverVoice?: boolean;
  scan: Scan;
  save: Save;
  jobs?: { id: string; title: string }[];
  jobId?: string;
  today: string;
  cancelHref: string;
}) {
  const [state, formAction, saving] = useActionState<FormState, FormData>(save, {});
  const [reading, startReading] = useTransition();
  const [scanNote, setScanNote] = useState<"" | "read" | "unread" | "failed">("");
  const [preview, setPreview] = useState("");
  const [fields, setFields] = useState({ vendor: "", amount: "", spent_on: today, category: "materials", receipt_path: "" });
  const input = useRef<HTMLInputElement>(null);
  const v = { ...fields, ...(state.values ?? {}) };

  const pick = (file: File | undefined) => {
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    startReading(async () => {
      try {
        const blob = await shrink(file);
        const data = new FormData();
        data.set("photo", new File([blob], "receipt.jpg", { type: "image/jpeg" }));
        const res = await scan(data);
        if (!res.ok) return setScanNote("failed");
        setFields((f) => ({
          vendor: res.vendor || f.vendor, amount: res.amountDollars || f.amount, spent_on: res.date || f.spent_on,
          category: res.category || f.category, receipt_path: res.path,
        }));
        setScanNote(res.read ? "read" : "unread");
      } catch {
        setScanNote("failed");
      }
    });
  };

  return (
    <CheckedForm action={formAction} className="space-y-4 px-4" key={`${fields.receipt_path}-${scanNote}`}
      t={t} lang={lang} serverVoice={serverVoice} errors={state.fieldErrors} pending={saving}
      check={(f): Record<string, string> => (dollarsToCents((f.elements.namedItem("amount") as HTMLInputElement).value) ? {} : { amount: t.expenseNeedAmount })}>
      <input type="hidden" name="receipt_path" value={fields.receipt_path} />
      {jobId && <input type="hidden" name="job_id" value={jobId} />}
      <div className="card space-y-2 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {preview && <img src={preview} alt="" className="mx-auto max-h-56 rounded-xl object-contain" />}
        <input ref={input} type="file" accept="image/*" capture="environment" className="sr-only" data-testid="receipt-photo"
          onChange={(e) => pick(e.target.files?.[0])} />
        <button type="button" onClick={() => input.current?.click()} disabled={reading} className="btn-secondary w-full">
          {reading ? t.receiptReading : preview ? t.receiptRetake : `📸 ${t.receiptSnap}`}
        </button>
        {scanNote === "read" && <p className="text-sm font-medium text-brand-dark">✓ {t.receiptRead}</p>}
        {scanNote === "unread" && <p className="text-sm text-muted">{t.receiptUnread}</p>}
        {scanNote === "failed" && <p className="text-sm text-red-600">{t.receiptFailed}</p>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="amount" className="field-label">{t.expenseAmount}</label>
          <input id="amount" name="amount" inputMode="decimal" className="field-input" defaultValue={v.amount} placeholder="$0.00" required
            aria-invalid={state.fieldErrors?.amount} />
        </div>
        <div>
          <label htmlFor="spent_on" className="field-label">{t.jobDay}</label>
          <input id="spent_on" name="spent_on" type="date" className="field-input" defaultValue={v.spent_on} />
        </div>
      </div>
      <div>
        <label htmlFor="vendor" className="field-label">{t.expenseVendor}</label>
        <input id="vendor" name="vendor" className="field-input" defaultValue={v.vendor} maxLength={120} placeholder="Home Depot" />
      </div>
      <fieldset>
        <legend className="field-label">{t.expenseCategory}</legend>
        <div className="flex flex-wrap gap-2">
          {EXPENSE_CATEGORIES.map((c) => (
            <label key={c} className="rounded-full border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium has-[:checked]:border-brand has-[:checked]:bg-brand-light">
              <input type="radio" name="category" value={c} className="sr-only" defaultChecked={v.category === c} />
              {t.expenseCategories[c]}
            </label>
          ))}
        </div>
      </fieldset>
      {jobs && (
        <div>
          <label htmlFor="job_id" className="field-label">{t.expenseJob}</label>
          <KeptSelect id="job_id" name="job_id" className="field-input" defaultValue={(state.values?.job_id as string) ?? ""}>
            <option value="">{t.expenseNoJob}</option>
            {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
          </KeptSelect>
        </div>
      )}
      <div>
        <label htmlFor="note" className="field-label">{t.notes}</label>
        <input id="note" name="note" className="field-input" defaultValue={state.values?.note ?? ""} maxLength={300} />
      </div>
      {state.error && <p className="text-sm text-red-600">{state.error === "required" ? t.expenseNeedAmount : t.errorGeneric}</p>}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <a href={cancelHref} className="btn-secondary">{t.cancel}</a>
        <button className="btn-primary" disabled={saving || reading}>{saving ? t.saving : t.save}</button>
      </div>
    </CheckedForm>
  );
}

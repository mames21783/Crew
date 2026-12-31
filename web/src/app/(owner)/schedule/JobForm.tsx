"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import type { Dict, Lang } from "@/lib/dictionary";
import type { FormState } from "@/lib/forms";
import { AddressInput } from "@/components/AddressInput";
import { CheckedForm } from "@/components/CheckedForm";
import { GuideMark } from "@/components/Guide";
import { KeptSelect } from "@/components/KeptSelect";
import { MoneyInput } from "@/components/MoneyInput";
import { jobAddress } from "@/lib/address";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

export type JobFormValues = {
  id?: string;
  title: string;
  customer_id: string;
  estimate_id: string;
  address: string;
  day: string;
  start_time: string;
  days: number;
  notes: string;
  quoted: string;
  crew: string[];
};

export function JobForm({ t, lang, serverVoice, action, job, customers, crew, cancelHref, guided = false }: {
  /** From the tutorial, with the pointers on. */
  guided?: boolean;
  t: Dict;
  lang: Lang;
  serverVoice: boolean;
  action: Action;
  job: JobFormValues;
  customers: { id: string; name: string; address: string }[];
  crew: { id: string; name: string; role: string }[];
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const v = { ...job, ...(state.values ?? {}) } as Record<string, string | number | string[]>;
  const bad = state.fieldErrors ?? {};
  const [address, setAddress] = useState<{ text: string; n: number } | undefined>();
  const savedAddress = (id: string) => customers.find((c) => c.id === id)?.address.trim() ?? "";
  const [customer, setCustomer] = useState(String(v.customer_id ?? ""));

  /** The customer's saved address goes in the box, unless the owner wrote a different one. */
  const customerChosen = (select: HTMLSelectElement) => {
    const now = (select.form?.elements.namedItem("address") as HTMLInputElement | null)?.value.trim() ?? "";
    const before = savedAddress(customer);
    const next = savedAddress(select.value);
    setCustomer(select.value);
    const text = !now || now === before ? next : jobAddress(now, next);
    if (text !== now) setAddress((a) => ({ text, n: (a?.n ?? 0) + 1 }));
  };

  return (
    <CheckedForm action={formAction} className="space-y-4 px-4" t={t} lang={lang} serverVoice={serverVoice} errors={state.fieldErrors} pending={pending}>
      {job.id && <input type="hidden" name="$id" value={job.id} />}
      {guided && <GuideMark />}
      <input type="hidden" name="estimate_id" value={job.estimate_id} />
      <div>
        <label htmlFor="title" className="field-label">{t.jobWhat}</label>
        <input id="title" name="title" className="field-input" defaultValue={String(v.title ?? "")} required maxLength={160}
          placeholder={t.jobWhatPh} aria-invalid={bad.title} />
        {bad.title && <p className="mt-1 text-sm text-red-600">{t.missField.replace("{field}", t.jobWhat)}</p>}
      </div>
      <div>
        <label htmlFor="customer_id" className="field-label">{t.customer}</label>
        <KeptSelect id="customer_id" name="customer_id" className="field-input" defaultValue={String(v.customer_id ?? "")}
          onChange={(e) => customerChosen(e.currentTarget)}>
          <option value="">{t.jobNoCustomer}</option>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </KeptSelect>
      </div>
      <div>
        <label htmlFor="address" className="field-label">{t.address}</label>
        <AddressInput id="address" name="address" defaultValue={String(v.address ?? "")} maxLength={300} placeholder={t.jobAddressPh} fill={address}
          known={savedAddress(customer)} which={t.addressWhich} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="day" className="field-label">{t.jobDay}</label>
          <input id="day" name="day" type="date" className="field-input" defaultValue={String(v.day ?? "")} required aria-invalid={bad.day} />
        </div>
        <div>
          <label htmlFor="start_time" className="field-label">{t.jobTime}</label>
          <input id="start_time" name="start_time" type="time" className="field-input" defaultValue={String(v.start_time ?? "")} step={900} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="days" className="field-label">{t.jobDays}</label>
          <input id="days" name="days" type="number" inputMode="numeric" min={1} max={60} className="field-input" defaultValue={String(v.days ?? 1)} />
        </div>
        <div>
          <label htmlFor="quoted" className="field-label">{t.jobQuoted}</label>
          <MoneyInput id="quoted" name="quoted" defaultValue={String(v.quoted ?? "")} invalid={bad.quoted} />
        </div>
      </div>
      <fieldset>
        <legend className="field-label">{t.jobWho}</legend>
        {crew.length === 0 ? (
          <p className="text-sm text-muted">
            {t.jobNoCrewYet} <Link href="/team" className="font-semibold text-brand">{t.teamAdd}</Link>
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {crew.map((c) => (
              <label key={c.id} className="rounded-full border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium has-[:checked]:border-brand has-[:checked]:bg-brand-light">
                <input type="checkbox" name="crew" value={c.id} className="sr-only" defaultChecked={(job.crew ?? []).includes(c.id)} />
                👷 {c.name}
              </label>
            ))}
          </div>
        )}
      </fieldset>
      <div>
        <label htmlFor="notes" className="field-label">{t.jobNotes}</label>
        <textarea id="notes" name="notes" autoComplete="off" rows={3} className="field-input" placeholder={t.jobNotesPh} defaultValue={String(v.notes ?? "")} maxLength={2000} />
      </div>
      {state.error === "errorGeneric" && <p className="text-sm text-red-600">{t.errorGeneric}</p>}
      <div className="grid grid-cols-2 gap-3 pt-2">
        <Link href={cancelHref} className="btn-secondary">{t.cancel}</Link>
        <button data-guide="save" className="btn-primary" disabled={pending}>{pending ? t.saving : t.save}</button>
      </div>
    </CheckedForm>
  );
}

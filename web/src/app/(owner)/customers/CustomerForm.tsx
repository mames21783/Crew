"use client";

import { useActionState } from "react";
import Link from "next/link";
import type { Dict } from "@/lib/dictionary";
import type { FormState } from "@/lib/forms";
import type { Customer } from "@/lib/data";
import { CUSTOMER_SOURCES } from "@/config/sources";
import { AddressInput } from "@/components/AddressInput";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

export function CustomerForm({
  t,
  action,
  customer,
  cancelHref,
}: {
  t: Dict;
  action: Action;
  customer?: Customer;
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const v = state.values ?? (customer as unknown as Record<string, string>) ?? {};
  const bad = state.fieldErrors ?? {};
  const lang = v.language ?? "en";

  return (
    <form action={formAction} className="space-y-4 px-4">
      {customer && <input type="hidden" name="$id" value={customer.id} />}
      <div>
        <label htmlFor="name" className="field-label">{t.name}</label>
        <input id="name" name="name" className="field-input" defaultValue={v.name}
          required maxLength={120} autoComplete="off" aria-invalid={bad.name} />
        {bad.name && <p className="mt-1 text-sm text-red-600">{t.required}</p>}
      </div>
      <div>
        <label htmlFor="phone" className="field-label">{t.phone}</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" className="field-input"
          placeholder="(914) 555-0123" defaultValue={v.phone} maxLength={40} />
      </div>
      <div>
        <label htmlFor="address" className="field-label">{t.address}</label>
        <AddressInput id="address" name="address" defaultValue={v.address}
          maxLength={300} placeholder={t.addressPh} describedBy="address-help" />
        <p id="address-help" className="mt-1 text-xs text-gray-500">{t.addressHelp}</p>
      </div>
      <div>
        <label htmlFor="email" className="field-label">{t.email}</label>
        <input id="email" name="email" type="email" inputMode="email" className="field-input"
          defaultValue={v.email} maxLength={200} aria-invalid={bad.email} />
        {bad.email && <p className="mt-1 text-sm text-red-600">{t.errorGeneric}</p>}
      </div>
      <fieldset>
        <legend className="field-label">{t.customerLanguage}</legend>
        <div className="grid grid-cols-2 gap-2">
          {([["en", t.langEnglish], ["es", t.langSpanish]] as const).map(([value, label]) => (
            <label key={value}
              className="flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 py-3 has-[:checked]:border-brand has-[:checked]:bg-brand-light">
              <input type="radio" name="language" value={value} className="accent-brand"
                defaultChecked={lang === value} />
              <span className="text-sm font-medium">{label}</span>
            </label>
          ))}
        </div>
        <p className="mt-1 text-xs text-gray-500">{t.customerLanguageHelp}</p>
      </fieldset>
      <fieldset>
        <legend className="field-label">{t.sourceLabel}</legend>
        <div className="flex flex-wrap gap-2">
          {([["", t.sourceUnknown], ...CUSTOMER_SOURCES.map((k) => [k, t.sources[k]])] as [string, string][]).map(([value, label]) => (
            <label key={value || "none"}
              className="rounded-full border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium has-[:checked]:border-brand has-[:checked]:bg-brand-light">
              <input type="radio" name="source" value={value} className="sr-only"
                defaultChecked={(v.source ?? "") === value} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="notes" className="field-label">{t.notes}</label>
        <textarea id="notes" name="notes" rows={3} className="field-input" placeholder={t.notesPh}
          defaultValue={v.notes} maxLength={2000} />
      </div>
      {state.error === "errorGeneric" && <p className="text-sm text-red-600">{t.errorGeneric}</p>}
      <div className="grid grid-cols-2 gap-3 pt-2">
        <Link href={cancelHref} className="btn-secondary">{t.cancel}</Link>
        <button className="btn-primary" disabled={pending}>{pending ? t.saving : t.save}</button>
      </div>
    </form>
  );
}

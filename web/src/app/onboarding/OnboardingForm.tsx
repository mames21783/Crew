"use client";

import { useActionState } from "react";
import type { Dict, Lang } from "@/lib/dictionary";
import type { FormState } from "@/lib/forms";
import { createBusiness } from "./actions";

export function OnboardingForm({ t, lang }: { t: Dict; lang: Lang }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createBusiness, {});
  const v = state.values ?? {};
  const bad = state.fieldErrors ?? {};
  const trades = [
    ["landscaping", t.tradeLandscaping],
    ["cleaning", t.tradeCleaning],
    ["both", t.tradeBoth],
    ["other", t.tradeOther],
  ] as const;

  return (
    <form action={action} className="mt-5 space-y-4">
      <input type="hidden" name="lang" value={lang} />
      <div>
        <label htmlFor="name" className="field-label">{t.businessName}</label>
        <input id="name" name="name" className="field-input" placeholder={t.businessNamePh}
          defaultValue={v.name} required maxLength={120} aria-invalid={bad.name} />
        {bad.name && <p className="mt-1 text-sm text-red-600">{t.required}</p>}
      </div>
      <div>
        <label htmlFor="owner_name" className="field-label">{t.ownerName}</label>
        <input id="owner_name" name="owner_name" className="field-input" autoComplete="name"
          defaultValue={v.owner_name} maxLength={120} />
      </div>
      <div>
        <label htmlFor="phone" className="field-label">{t.businessPhone}</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" className="field-input"
          autoComplete="tel" placeholder="(914) 555-0187" defaultValue={v.phone} maxLength={40} />
      </div>
      <fieldset>
        <legend className="field-label">{t.trade}</legend>
        <div className="grid grid-cols-2 gap-2">
          {trades.map(([value, label]) => (
            <label key={value}
              className="flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 py-3 has-[:checked]:border-brand has-[:checked]:bg-brand-light">
              <input type="radio" name="trade" value={value} className="accent-brand"
                defaultChecked={(v.trade ?? "landscaping") === value} />
              <span className="text-sm font-medium">{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {state.error === "errorGeneric" && <p className="text-sm text-red-600">{t.errorGeneric}</p>}
      <button className="btn-primary" disabled={pending}>
        {pending ? t.saving : t.saveContinue}
      </button>
    </form>
  );
}

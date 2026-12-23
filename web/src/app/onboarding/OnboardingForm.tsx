"use client";

import { useActionState } from "react";
import type { Dict, Lang } from "@/lib/dictionary";
import type { FormState } from "@/lib/forms";
import { CheckedForm } from "@/components/CheckedForm";
import type { StartNames } from "@/lib/start";
import { TradePicker } from "@/components/TradePicker";
import { createBusiness } from "./actions";

export function OnboardingForm({ t, lang, names }: { t: Dict; lang: Lang; names: StartNames }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createBusiness, {});
  const v = state.values ?? {};
  const bad = state.fieldErrors ?? {};

  return (
    <CheckedForm action={action} className="mt-5 space-y-4" t={t} lang={lang} errors={state.fieldErrors} pending={pending}>
      <input type="hidden" name="lang" value={lang} />
      <div>
        <label htmlFor="name" className="field-label">{t.businessName}</label>
        <input id="name" name="name" className="field-input" placeholder={t.businessNamePh}
          defaultValue={v.name ?? names.business} required maxLength={120} aria-invalid={bad.name} />
        {bad.name && <p className="mt-1 text-sm text-red-600">{t.missField.replace("{field}", t.businessName)}</p>}
      </div>
      <div>
        <label htmlFor="owner_name" className="field-label">{t.ownerName}</label>
        <input id="owner_name" name="owner_name" className="field-input" autoComplete="name"
          defaultValue={v.owner_name ?? names.owner} maxLength={120} />
      </div>
      <div>
        <label htmlFor="phone" className="field-label">{t.businessPhone}</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" className="field-input"
          autoComplete="tel" placeholder="(914) 555-0187" defaultValue={v.phone} maxLength={40} />
      </div>
      <div>
        <label htmlFor="trades-box" className="field-label">{t.trade}</label>
        <TradePicker t={t} lang={lang} required selected={v.trades ? v.trades.split(",") : []} />
      </div>
      {state.error === "errorGeneric" && <p className="text-sm text-red-600">{t.errorGeneric}</p>}
      <button className="btn-primary" disabled={pending}>
        {pending ? t.saving : t.saveContinue}
      </button>
    </CheckedForm>
  );
}

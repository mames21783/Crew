"use client";

import { useActionState, useEffect, useRef } from "react";
import type { Dict, Lang } from "@/lib/dictionary";
import type { FormState } from "@/lib/forms";
import { CheckedForm } from "@/components/CheckedForm";
import { GuideMark } from "@/components/Guide";
import { addCrewMember } from "./actions";

export function AddCrewForm({ t, lang, serverVoice, canAddOffice, guided = false }: { /** From the tutorial, with the pointers on. */ guided?: boolean; t: Dict; lang: Lang; serverVoice: boolean; canAddOffice: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addCrewMember, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) form.current?.reset(); }, [state]);
  const roles: [string, string][] = [["worker", t.roleWorker], ["crew_lead", t.roleCrewLead], ...(canAddOffice ? [["office", t.roleOffice] as [string, string]] : [])];
  return (
    <CheckedForm ref={form} action={action} className="card space-y-3" data-testid="add-crew-form"
      t={t} lang={lang} serverVoice={serverVoice} errors={state.fieldErrors} pending={pending}>
      {guided && <GuideMark />}
      <h2 className="font-bold">➕ {t.teamAdd}</h2>
      <div>
        <label htmlFor="crew-name" className="field-label">{t.name}</label>
        <input id="crew-name" name="name" className="field-input" required maxLength={80} autoComplete="off" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="crew-phone" className="field-label">{t.phone}</label>
          <input id="crew-phone" name="phone" type="tel" inputMode="tel" className="field-input" maxLength={40} placeholder="(914) 555-0123" />
        </div>
        <div>
          <label htmlFor="crew-hourly" className="field-label">{t.crewPay}</label>
          <div className="flex gap-1.5">
            <input id="crew-hourly" name="hourly" inputMode="decimal" className="field-input min-w-0 flex-1" maxLength={10} placeholder="$25" />
            <select name="pay_type" aria-label={t.crewPayType} data-testid="crew-pay-type" className="field-input w-auto px-2" defaultValue="hourly">
              <option value="hourly">{t.crewPerHour}</option>
              <option value="daily">{t.crewPerDay}</option>
            </select>
          </div>
        </div>
      </div>
      <fieldset>
        <legend className="field-label">{t.crewRole}</legend>
        <div className="flex flex-wrap gap-2">
          {roles.map(([value, label]) => (
            <label key={value} className="rounded-full border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium has-[:checked]:border-brand has-[:checked]:bg-brand-light">
              <input type="radio" name="role" value={value} className="sr-only" defaultChecked={value === "worker"} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      {state.error && <p className="text-sm text-red-600">{state.error === "required" ? t.missField.replace("{field}", t.name) : t.errorGeneric}</p>}
      <button data-guide="save" className="btn-primary w-full" disabled={pending}>{pending ? t.saving : t.teamAddButton}</button>
    </CheckedForm>
  );
}

"use client";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import type { Dict, Lang } from "@/lib/dictionary";
import type { FormState } from "@/lib/forms";
import type { Customer } from "@/lib/data";
import { CUSTOMER_SOURCES } from "@/config/sources";
import { AddressInput } from "@/components/AddressInput";
import { CheckedForm } from "@/components/CheckedForm";
import { GuideMark } from "@/components/Guide";
import { VoiceCommand, type VoiceAnswer } from "@/components/VoiceCommand";
import { customerReadback } from "@/lib/voice-forms";
import { hearCustomer } from "../voice-actions";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

export function CustomerForm({
  t,
  action,
  customer,
  cancelHref,
  appLang,
  serverVoice,
  guided = false,
  backTo = "",
}: {
  /** The estimate this was opened from. */
  backTo?: string;
  /** Opened from the first steps, with the pointers on. */
  guided?: boolean;
  t: Dict;
  action: Action;
  customer?: Customer;
  cancelHref: string;
  /** The language the owner uses the app in. */
  appLang: Lang;
  /** True when recordings can go to the speech-to-text service. */
  serverVoice: boolean;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const v = state.values ?? (customer as unknown as Record<string, string>) ?? {};
  const bad = state.fieldErrors ?? {};
  const lang = v.language ?? "en";
  const form = useRef<HTMLFormElement>(null);
  const [address, setAddress] = useState<{ text: string; n: number } | undefined>();

  /** Puts what the owner said in the boxes; what they didn't mention stays. */
  const fillIn = async (text: string): Promise<VoiceAnswer> => {
    const f = form.current;
    if (!f) return { ok: false, said: [t.errorGeneric] };
    const box = (name: string) => f.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement;
    const res = await hearCustomer(text, { name: box("name").value, phone: box("phone").value, address: box("address").value, email: box("email").value });
    if (!res.ok) return { ok: false, said: [res.problem === "tooShort" ? t.voiceNothing : res.problem === "busy" ? t.aiErrBusy : t.errorGeneric] };
    const h = res.heard;
    for (const k of ["name", "phone", "email"] as const) if (h[k]) box(k).value = h[k];
    if (h.address) setAddress((a) => ({ text: h.address, n: (a?.n ?? 0) + 1 }));
    if (h.notes) {
      const notes = box("notes");
      if (!notes.value.includes(h.notes)) notes.value = [notes.value.trim(), h.notes].filter(Boolean).join("\n").slice(0, 2000);
    }
    for (const k of ["language", "source"] as const) {
      const choice = h[k] && f.querySelector<HTMLInputElement>(`input[name="${k}"][value="${h[k]}"]`);
      if (choice) choice.checked = true;
    }
    // The boxes were filled by code: let the list of what's missing know.
    f.dispatchEvent(new Event("input", { bubbles: true }));
    return { ok: Object.values(h).some(Boolean), said: customerReadback(h, box("name").value, appLang) };
  };

  return (
    <CheckedForm ref={form} action={formAction} className="space-y-4 px-4" t={t} lang={appLang} serverVoice={serverVoice}
      errors={state.fieldErrors} pending={pending} onWords={async (text) => {
        const a = await fillIn(text);
        // The last sentence says what to do next; the card says that itself.
        return a.ok ? { ...a, said: a.said.slice(0, -1) } : a;
      }}>
      <VoiceCommand t={t} lang={appLang} serverVoice={serverVoice} title={t.voiceCustomerTitle} help={t.voiceCustomerHelp}
        onWords={fillIn} testId="voice-customer" />
      {guided && <GuideMark />}
      {backTo && <input type="hidden" name="$estimate" value={backTo} />}
      {customer && <input type="hidden" name="$id" value={customer.id} />}
      <div>
        <label htmlFor="name" className="field-label">{t.name}</label>
        <input id="name" name="name" className="field-input" defaultValue={v.name}
          required maxLength={120} autoComplete="off" aria-invalid={bad.name} />
        {bad.name && <p className="mt-1 text-sm text-red-600">{t.missField.replace("{field}", t.name)}</p>}
      </div>
      <div>
        <label htmlFor="phone" className="field-label">{t.phone}</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" className="field-input"
          placeholder="(914) 555-0123" defaultValue={v.phone} maxLength={40} />
      </div>
      <div>
        <label htmlFor="address" className="field-label">{t.address}</label>
        <AddressInput id="address" name="address" defaultValue={v.address}
          maxLength={300} placeholder={t.addressPh} describedBy="address-help" fill={address} which={t.addressWhich} />
        <p id="address-help" className="mt-1 text-xs text-gray-500">{t.addressHelp}</p>
      </div>
      <div>
        <label htmlFor="email" className="field-label">{t.email}</label>
        <input id="email" name="email" type="email" inputMode="email" className="field-input"
          defaultValue={v.email} maxLength={200} aria-invalid={bad.email} />
        {bad.email && <p className="mt-1 text-sm text-red-600">{t.missFix.replace("{field}", t.email)}</p>}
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
        <textarea id="notes" name="notes" autoComplete="off" rows={3} className="field-input" placeholder={t.notesPh}
          defaultValue={v.notes} maxLength={2000} />
      </div>
      {state.error === "errorGeneric" && <p className="text-sm text-red-600">{t.errorGeneric}</p>}
      <div className="grid grid-cols-2 gap-3 pt-2">
        <Link href={cancelHref} className="btn-secondary">{t.cancel}</Link>
        <button data-guide="save" className="btn-primary" disabled={pending}>{pending ? t.saving : t.save}</button>
      </div>
    </CheckedForm>
  );
}

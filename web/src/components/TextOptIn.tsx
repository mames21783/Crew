"use client";

import { useActionState, useState } from "react";
import { optInToTexts, type OptInState } from "@/app/text-optin-action";
import { formatPhone } from "@/lib/phone";

const WORDS = {
  en: {
    check: "Text me about this job",
    phone: "Mobile number",
    disclosure: (b: string) =>
      `By checking this box you agree to get text messages from Cuadrix (Ames Capital Group LLC) for ${b} about this job: estimates, invoices, payment reminders, appointments and replies. Msg frequency varies. Msg & data rates may apply. Reply HELP for help, STOP to opt out. Consent is not a condition of purchase.`,
    save: "Save",
    done: "You're signed up for texts about this job. Reply STOP at any time to stop.",
    on: (p: string) => `You get texts about this job at ${p}. Reply STOP at any time to stop.`,
    // Before the carriers approve texting, nothing is sent yet, so it doesn't say they already get texts.
    soon: "Saved. When our texting starts, you'll get texts about this job. Until then, we'll call or write to you.",
    phoneError: "Enter a 10-digit US mobile number.",
    agreeError: "Check the box to get texts.",
    other: "Something went wrong. Please try again.",
    privacy: "Privacy", terms: "Terms",
  },
  es: {
    check: "Envíenme textos sobre este trabajo",
    phone: "Número de celular",
    disclosure: (b: string) =>
      `Al marcar esta casilla, acepta recibir mensajes de texto de Cuadrix (Ames Capital Group LLC) de parte de ${b} sobre este trabajo: presupuestos, facturas, recordatorios de pago, citas y respuestas. La cantidad varía. Pueden aplicar tarifas de mensajes y datos. Responda HELP para ayuda, STOP para cancelar. Aceptar no es requisito para comprar.`,
    save: "Guardar",
    done: "Listo, recibirá textos sobre este trabajo. Responda STOP cuando quiera para dejar de recibirlos.",
    on: (p: string) => `Recibe textos sobre este trabajo al ${p}. Responda STOP cuando quiera para dejar de recibirlos.`,
    soon: "Guardado. Cuando empecemos a enviar textos, recibirá los de este trabajo. Mientras tanto, le llamamos o le escribimos.",
    phoneError: "Escriba un número de celular de EE. UU. de 10 dígitos.",
    agreeError: "Marque la casilla para recibir textos.",
    other: "Algo salió mal. Intente otra vez.",
    privacy: "Privacidad", terms: "Términos",
  },
};

/**
 * "Text me about this job" on the customer's estimate and invoice pages: the opt-in
 * Cuadrix shows carriers for its A2P 10DLC campaign. Starts unchecked, always.
 */
export function TextOptIn({ kind, token, lang, business, phone, on, live, disabled }: {
  kind: "estimate" | "invoice"; token: string; lang: "es" | "en"; business: string; phone: string; on: boolean; /** Texting is approved and on. */ live: boolean; disabled: boolean;
}) {
  const w = WORDS[lang];
  const [state, action, pending] = useActionState<OptInState, FormData>(optInToTexts, {});
  const [checked, setChecked] = useState(false);
  if (on || state.done) {
    return (
      <p role="status" className="card mt-3 text-sm text-gray-700 print:hidden" data-testid="text-optin-on">
        📱 {!live ? w.soon : state.done ? w.done : w.on(formatPhone(phone))}
      </p>
    );
  }
  return (
    <form action={action} className="card mt-3 space-y-3 print:hidden" data-testid="text-optin">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="token" value={token} />
      <label className="flex items-start gap-3 text-[15px] font-semibold">
        <input type="checkbox" name="agree" checked={checked} onChange={(e) => setChecked(e.target.checked)}
          disabled={disabled} className="mt-1 h-5 w-5 accent-[var(--color-brand)]" />
        <span>📱 {w.check}</span>
      </label>
      {checked && (
        <>
          <div>
            <label htmlFor="optin-phone" className="field-label">{w.phone}</label>
            <input id="optin-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={20}
              defaultValue={phone ? formatPhone(phone) : ""} className="field-input" disabled={disabled} />
          </div>
          <button className="btn-primary" disabled={disabled || pending}>{w.save}</button>
        </>
      )}
      <p className="text-xs leading-relaxed text-muted">
        {w.disclosure(business)}{" "}
        <a href={`/privacy?lang=${lang}`} className="underline">{w.privacy}</a> · <a href={`/terms?lang=${lang}`} className="underline">{w.terms}</a>
      </p>
      {state.error && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {state.error === "phone" ? w.phoneError : state.error === "agree" ? w.agreeError : w.other}
        </p>
      )}
    </form>
  );
}

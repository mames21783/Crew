"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Dict } from "@/lib/dictionary";
import type { LoginMethod } from "@/lib/env";
import { formatPhone, normalizePhone } from "@/lib/phone";

type Step = "contact" | "code";

/** Turn a Supabase sign-in error into words the owner understands. */
function explain(t: Dict, error: { status?: number; code?: string; message?: string }) {
  const msg = (error.message ?? "").toLowerCase();
  if (error.status === 429 || error.code?.includes("rate_limit") || msg.includes("rate limit"))
    return t.tooManyTries;
  if (msg.includes("not authorized") || error.code === "email_address_not_authorized")
    return t.emailNotAllowed;
  return error.message ? `${t.loginError} (${error.message})` : t.loginError;
}

export function LoginForm({ t, methods }: { t: Dict; methods: LoginMethod[] }) {
  const router = useRouter();
  const [method, setMethod] = useState<LoginMethod>(methods[0]);
  const [step, setStep] = useState<Step>("contact");
  const [contact, setContact] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    const supabase = createClient();
    let target = contact.trim();
    if (method === "phone") {
      const phone = normalizePhone(target);
      if (!phone) return setError(t.loginError);
      target = phone;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      return setError(t.loginError);
    }
    setBusy(true);
    const { error } =
      method === "phone"
        ? await supabase.auth.signInWithOtp({ phone: target })
        : await supabase.auth.signInWithOtp({
            email: target,
            options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
          });
    setBusy(false);
    if (error) {
      console.error("Sign-in code request failed", error);
      return setError(explain(t, error));
    }
    setSentTo(target);
    setCode("");
    setStep("code");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const token = code.replace(/\D/g, "");
    if (token.length < 6) return setError(t.codeError);
    setBusy(true);
    const supabase = createClient();
    const { error } =
      method === "phone"
        ? await supabase.auth.verifyOtp({ phone: sentTo, token, type: "sms" })
        : await supabase.auth.verifyOtp({ email: sentTo, token, type: "email" });
    if (error) {
      setBusy(false);
      return setError(t.codeError);
    }
    router.replace("/home");
    router.refresh();
  }

  if (step === "code") {
    return (
      <form onSubmit={verify} className="mt-5 space-y-4">
        <p className="text-sm text-gray-700">
          {t.codeSentTo}{" "}
          <strong>{method === "phone" ? formatPhone(sentTo) : sentTo}</strong>{" "}
          <button
            type="button"
            className="font-semibold text-brand underline"
            onClick={() => setStep("contact")}
          >
            {t.changeContact}
          </button>
        </p>
        <div>
          <label htmlFor="code" className="field-label">
            {t.codeLabel}
          </label>
          <input
            id="code"
            className="field-input text-center text-2xl tracking-[0.5em]"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={8}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoFocus
          />
        </div>
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}
        <button className="btn-primary" disabled={busy}>
          {busy ? t.verifying : t.verify}
        </button>
        <button type="button" className="btn-secondary" disabled={busy} onClick={() => sendCode()}>
          {t.resend}
        </button>
        {method === "email" && <p className="text-xs text-gray-500">{t.orOpenLink}</p>}
      </form>
    );
  }

  return (
    <form onSubmit={sendCode} className="mt-5 space-y-4">
      {methods.length > 1 && (
        <div className="grid grid-cols-2 gap-2">
          {methods.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMethod(m);
                setContact("");
                setError(null);
              }}
              className={`rounded-xl px-3 py-2 text-sm font-semibold ${
                method === m ? "bg-brand-light text-brand" : "bg-gray-100 text-gray-600"
              }`}
            >
              {m === "phone" ? t.usePhone : t.useEmail}
            </button>
          ))}
        </div>
      )}
      <div>
        <label htmlFor="contact" className="field-label">
          {method === "phone" ? t.phoneLabel : t.emailLabel}
        </label>
        <input
          id="contact"
          className="field-input"
          type={method === "phone" ? "tel" : "email"}
          inputMode={method === "phone" ? "tel" : "email"}
          autoComplete={method === "phone" ? "tel" : "email"}
          placeholder={method === "phone" ? "(914) 555-0187" : "nombre@correo.com"}
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          required
        />
      </div>
      {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      <button className="btn-primary" disabled={busy}>
        {busy ? t.sending : t.sendCode}
      </button>
    </form>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Dict } from "@/lib/dictionary";
import { formatPhone, normalizePhone } from "@/lib/phone";

type Kind = "email" | "phone";
type AuthError = { status?: number; code?: string; message?: string };

/**
 * Settings card: the email and cell number this owner can get sign-in codes at.
 * Adding the other one here keeps a single account, instead of a second, empty
 * account the first time they sign in the other way.
 */
export function SignInWays({
  t,
  email,
  phone,
  phoneOn,
}: {
  t: Dict;
  email: string | null;
  phone: string | null;
  /** Codes by text/WhatsApp are switched on for this app. */
  phoneOn: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<Kind | null>(null);
  const [value, setValue] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  function open(kind: Kind) {
    setEditing(kind);
    setValue("");
    setSentTo("");
    setCode("");
    setError(null);
    setDone(null);
  }

  function explain(kind: Kind, e: AuthError) {
    const msg = (e.message ?? "").toLowerCase();
    if (e.code === "phone_exists" || e.code === "email_exists" || msg.includes("already been registered"))
      return kind === "phone" ? t.phoneTaken : t.emailTaken;
    if (e.status === 429 || e.code?.includes("rate_limit") || msg.includes("rate limit") || msg.includes("seconds"))
      return t.waitAMinute;
    return e.message ? `${t.loginError} (${e.message})` : t.loginError;
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError(null);
    const target = editing === "phone" ? normalizePhone(value) : value.trim();
    if (!target || (editing === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target))) return setError(t.loginError);
    setBusy(true);
    const supabase = createClient();
    const { error } =
      editing === "phone"
        ? await supabase.auth.updateUser({ phone: target })
        : await supabase.auth.updateUser(
            { email: target },
            { emailRedirectTo: `${window.location.origin}/auth/callback` },
          );
    setBusy(false);
    if (error) {
      console.error("Add sign-in way failed", error);
      return setError(explain(editing, error));
    }
    setSentTo(target);
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError(null);
    const token = code.replace(/\D/g, "");
    if (token.length < 6) return setError(t.codeError);
    setBusy(true);
    const supabase = createClient();
    const { error } =
      editing === "phone"
        ? await supabase.auth.verifyOtp({ phone: sentTo, token, type: "phone_change" })
        : await supabase.auth.verifyOtp({ email: sentTo, token, type: "email_change" });
    setBusy(false);
    if (error) return setError(t.codeError);
    setDone(editing === "phone" ? t.phoneAdded : t.emailAdded);
    setEditing(null);
    router.refresh();
  }

  return (
    <section className="card mx-4 mt-4" aria-labelledby="ways-in">
      <h2 id="ways-in" className="text-xs font-semibold tracking-wide text-gray-500 uppercase">
        {t.waysIn}
      </h2>
      {phoneOn && <p className="mt-1 text-sm text-gray-600">{t.waysInHelp}</p>}
      <ul className="mt-3 space-y-2 text-sm">
        <li className="flex items-center justify-between gap-3">
          <span>
            ✉️ <strong>{email ?? t.noEmailYet}</strong>
          </span>
          {!email && editing !== "email" && (
            <button type="button" className="font-semibold text-brand underline" onClick={() => open("email")}>
              {t.addEmail}
            </button>
          )}
        </li>
        {phoneOn && (
          <li className="flex items-center justify-between gap-3">
            <span>
              📱 <strong>{phone ? formatPhone(phone) : t.noPhoneYet}</strong>
            </span>
            {editing !== "phone" && (
              <button type="button" className="font-semibold text-brand underline" onClick={() => open("phone")}>
                {phone ? t.changePhone : t.addPhone}
              </button>
            )}
          </li>
        )}
      </ul>

      {done && <p className="mt-3 rounded-xl bg-brand-light p-3 text-sm text-gray-800">✓ {done}</p>}

      {editing && !sentTo && (
        <form onSubmit={send} className="mt-4 space-y-3">
          <div>
            <label htmlFor="new-way" className="field-label">
              {editing === "phone" ? t.newPhoneLabel : t.newEmailLabel}
            </label>
            <input
              id="new-way"
              className="field-input"
              type={editing === "phone" ? "tel" : "email"}
              inputMode={editing === "phone" ? "tel" : "email"}
              autoComplete={editing === "phone" ? "tel" : "email"}
              placeholder={editing === "phone" ? "(914) 555-0187" : "nombre@correo.com"}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              required
              autoFocus
            />
          </div>
          {error && <p className="text-sm font-medium text-red-600">{error}</p>}
          <button className="btn-primary" disabled={busy}>
            {busy ? t.sending : t.sendCode}
          </button>
          <button type="button" className="btn-secondary" disabled={busy} onClick={() => setEditing(null)}>
            {t.cancel}
          </button>
        </form>
      )}

      {editing && sentTo && (
        <form onSubmit={confirm} className="mt-4 space-y-3">
          <p className="text-sm text-gray-700">
            {t.confirmCodeTo} <strong>{editing === "phone" ? formatPhone(sentTo) : sentTo}</strong>
          </p>
          <div>
            <label htmlFor="way-code" className="field-label">
              {t.codeLabel}
            </label>
            <input
              id="way-code"
              className="field-input text-center text-2xl tracking-[0.3em]"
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
            {busy ? t.verifying : t.confirm}
          </button>
          <button type="button" className="btn-secondary" disabled={busy} onClick={() => setEditing(null)}>
            {t.cancel}
          </button>
          {editing === "email" && <p className="text-xs text-gray-500">{t.emailChangeLinkNote}</p>}
        </form>
      )}
    </section>
  );
}

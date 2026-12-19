"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { fill, type Dict } from "@/lib/dictionary";
import type { LoginMethod } from "@/lib/env";
import { formatPhone, normalizePhone } from "@/lib/phone";

type Step = "contact" | "code";

type AuthError = { status?: number; code?: string; message?: string };

/** Seconds to wait between codes (Supabase refuses a new one sooner). */
const WAIT_SECONDS = 60;
/** A code is good for an hour, so a code sent within that time can still be used. */
const CODE_LIFE_MS = 60 * 60 * 1000;
const LAST_SENT_KEY = "cuadrix.lastCodeSent";

function isRateLimit(error: AuthError) {
  const msg = (error.message ?? "").toLowerCase();
  return error.status === 429 || !!error.code?.includes("rate_limit") || msg.includes("rate limit");
}

/** When this phone last got a code sent to this email or number (ms), if it remembers. */
function lastSentTo(target: string): number | null {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_SENT_KEY) ?? "null");
    return saved?.target === target && typeof saved.at === "number" ? saved.at : null;
  } catch {
    return null;
  }
}

function rememberSent(target: string, at: number) {
  try {
    localStorage.setItem(LAST_SENT_KEY, JSON.stringify({ target, at }));
  } catch {
    // Private mode or storage full: the wait timer on screen still works.
  }
}

/** Turn a Supabase sign-in error into words the owner understands. */
function explain(t: Dict, error: AuthError) {
  const msg = (error.message ?? "").toLowerCase();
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
  const [notice, setNotice] = useState<string | null>(null);
  // When the next code can be asked for (ms), and a clock to count down to it.
  const [nextSendAt, setNextSendAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const waitLeft = Math.max(0, Math.ceil((nextSendAt - now) / 1000));

  useEffect(() => {
    if (nextSendAt <= Date.now()) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [nextSendAt]);

  function startWait(from: number) {
    setNextSendAt(from + WAIT_SECONDS * 1000);
    setNow(Date.now());
  }

  /** Go to the code box, telling the person to use the code already in their inbox. */
  function openCodeBox(target: string, sentAt: number, message: string | null = t.alreadySent) {
    setSentTo(target);
    setCode("");
    setNotice(message);
    startWait(sentAt);
    setStep("code");
  }

  /** The email or phone as Supabase wants it, or null (and an error shown) if it isn't valid. */
  function checkedContact(): string | null {
    const target = contact.trim();
    if (method === "phone") {
      const phone = normalizePhone(target);
      if (!phone) setError(t.loginError);
      return phone || null;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      setError(t.loginError);
      return null;
    }
    return target;
  }

  /** Skip sending: the person already has a code in their inbox. */
  function haveCode() {
    setError(null);
    setNotice(null);
    const target = checkedContact();
    if (!target) return;
    setSentTo(target);
    setCode("");
    setStep("code");
  }

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    setNotice(null);
    const target = checkedContact();
    if (!target) return;
    const supabase = createClient();
    // A code went to this same address less than a minute ago: don't ask Supabase
    // again (it would refuse), just send the person to the code box.
    const prev = lastSentTo(target);
    if (prev && Date.now() - prev < WAIT_SECONDS * 1000) return openCodeBox(target, prev);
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
      if (isRateLimit(error)) {
        console.warn("Sign-in code not sent: rate limit", error.message);
        // A code they already got still works for an hour, so always open the code box.
        const recent = prev && Date.now() - prev < CODE_LIFE_MS;
        return openCodeBox(target, Date.now(), recent ? t.alreadySent : t.tooManyTries);
      }
      console.error("Sign-in code request failed", error);
      return setError(explain(t, error));
    }
    const sentAt = Date.now();
    rememberSent(target, sentAt);
    startWait(sentAt);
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
            onClick={() => {
              setError(null);
              setNotice(null);
              setStep("contact");
            }}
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
            className="field-input text-center text-2xl tracking-[0.3em]"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={8}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoFocus
          />
        </div>
        {notice && <p className="rounded-xl bg-brand-light p-3 text-sm text-gray-800">{notice}</p>}
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}
        <button className="btn-primary" disabled={busy}>
          {busy ? t.verifying : t.verify}
        </button>
        <button type="button" className="btn-secondary" disabled={busy || waitLeft > 0} onClick={() => sendCode()}>
          {waitLeft > 0 ? fill(t.resendIn, waitLeft) : t.resend}
        </button>
        <p className="text-xs text-gray-500">{t.useNewest}</p>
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
      <button type="button" className="w-full text-sm font-semibold text-brand underline" disabled={busy} onClick={haveCode}>
        {t.haveCode}
      </button>
    </form>
  );
}

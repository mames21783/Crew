"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { fill, type Dict } from "@/lib/dictionary";
import type { LoginMethod } from "@/lib/env";
import { formatPhone, normalizePhone } from "@/lib/phone";
import { NEXT_COOKIE } from "@/lib/next-path";
import { useRobotCheck } from "./useRobotCheck";

type Step = "contact" | "code";

type AuthError = { status?: number; code?: string; message?: string };

/** Seconds to wait between codes (Supabase refuses a new one sooner). */
const WAIT_SECONDS = 60;
/** How long a code works: an hour by email, 10 minutes by text or WhatsApp (Twilio Verify). */
const CODE_LIFE_MS: Record<LoginMethod, number> = {
  email: 60 * 60 * 1000,
  phone: 10 * 60 * 1000,
  whatsapp: 10 * 60 * 1000,
};
const LAST_SENT_KEY = "cuadrix.lastCodeSent";
/** The way this phone last chose to get its code, so it's picked next time. */
const METHOD_KEY = "cuadrix.loginMethod";

function savedMethod(): string | null {
  try {
    return localStorage.getItem(METHOD_KEY);
  } catch {
    return null;
  }
}
const noSubscribe = () => () => {};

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
  if (error.code === "captcha_failed" || msg.includes("captcha")) return t.robotFailed;
  return error.message ? `${t.loginError} (${error.message})` : t.loginError;
}

/** Keep (or forget) the screen to open for someone who signs in with the link in the email. */
function keepNext(next: string | null) {
  document.cookie = `${NEXT_COOKIE}=${next ? encodeURIComponent(next) : ""}; path=/; max-age=${next ? 3600 : 0}; samesite=lax`;
}

export function LoginForm({ t, methods, next }: { t: Dict; methods: LoginMethod[]; next: string | null }) {
  const router = useRouter();
  // Start on the way this phone used last time (null on the server, so the page matches it).
  const saved = useSyncExternalStore(noSubscribe, savedMethod, () => null);
  const [chosen, setMethod] = useState<LoginMethod | null>(null);
  const method: LoginMethod = chosen ?? (methods.find((m) => m === saved) || methods[0]);
  const isPhone = method !== "email";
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
  const { robotCheck, getToken } = useRobotCheck(t.robotTap);
  const waitLeft = Math.max(0, Math.ceil((nextSendAt - now) / 1000));

  function pickMethod(m: LoginMethod) {
    // Text and WhatsApp both use the cell number, so keep it when switching between them.
    if ((m === "email") !== (method === "email")) setContact("");
    setMethod(m);
    setError(null);
    try {
      localStorage.setItem(METHOD_KEY, m);
    } catch {
      // Private mode: it just won't be remembered.
    }
  }

  const sentNotice = method === "email" ? t.alreadySent : method === "whatsapp" ? t.alreadySentWhatsapp : t.alreadySentText;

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
  function openCodeBox(target: string, sentAt: number, message: string | null = sentNotice) {
    setSentTo(target);
    setCode("");
    setNotice(message);
    startWait(sentAt);
    setStep("code");
  }

  /** The email or phone as Supabase wants it, or null (and an error shown) if it isn't valid. */
  function checkedContact(): string | null {
    const target = contact.trim();
    if (isPhone) {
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
    keepNext(next);
    setBusy(true);
    const captchaToken = await getToken();
    const { error } =
      isPhone
        ? await supabase.auth.signInWithOtp({
            phone: target,
            options: { channel: method === "whatsapp" ? "whatsapp" : "sms", captchaToken },
          })
        : await supabase.auth.signInWithOtp({
            email: target,
            options: { emailRedirectTo: `${window.location.origin}/auth/callback`, captchaToken },
          });
    setBusy(false);
    if (error) {
      if (isRateLimit(error)) {
        console.warn("Sign-in code not sent: rate limit", error.message);
        // A code they already got still works for an hour, so always open the code box.
        const recent = prev && Date.now() - prev < CODE_LIFE_MS[method];
        return openCodeBox(target, Date.now(), recent ? sentNotice : isPhone ? t.tooManyTriesPhone : t.tooManyTries);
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
      // A WhatsApp code is checked the same way as a text code.
      isPhone
        ? await supabase.auth.verifyOtp({ phone: sentTo, token, type: "sms" })
        : await supabase.auth.verifyOtp({ email: sentTo, token, type: "email" });
    if (error) {
      setBusy(false);
      return setError(t.codeError);
    }
    keepNext(null);
    router.replace(next ?? "/home");
    router.refresh();
  }

  const codeForm = (
    <form onSubmit={verify} className="mt-5 space-y-4">
      <p className="text-sm text-gray-700">
        {t.codeSentTo}{" "}
        <strong>{isPhone ? formatPhone(sentTo) : sentTo}</strong>{" "}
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

  const contactForm = (
    <form onSubmit={sendCode} className="mt-5 space-y-4">
      {methods.length > 1 && (
        <fieldset>
          <legend className="field-label">{t.howToGetCode}</legend>
          <div className={`grid gap-2 ${methods.length > 2 ? "grid-cols-3" : "grid-cols-2"}`}>
            {methods.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={method === m}
                onClick={() => pickMethod(m)}
                className={`rounded-xl px-3 py-2 text-sm font-semibold ${
                  method === m ? "bg-brand-light text-brand ring-2 ring-brand" : "bg-gray-100 text-gray-600"
                }`}
              >
                {m === "phone" ? t.usePhone : m === "whatsapp" ? t.useWhatsapp : t.useEmail}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <div>
        <label htmlFor="contact" className="field-label">
          {isPhone ? t.phoneLabel : t.emailLabel}
        </label>
        <input
          id="contact"
          className="field-input"
          type={isPhone ? "tel" : "email"}
          inputMode={isPhone ? "tel" : "email"}
          autoComplete={isPhone ? "tel" : "email"}
          placeholder={isPhone ? "(914) 555-0187" : "nombre@correo.com"}
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          required
        />
        {isPhone && methods.includes("email") && <p className="mt-2 text-xs text-gray-500">{t.phoneSameAccount}</p>}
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

  // The robot check sits outside both forms, so it stays put when the screen changes.
  return (
    <>
      {step === "code" ? codeForm : contactForm}
      {robotCheck}
    </>
  );
}

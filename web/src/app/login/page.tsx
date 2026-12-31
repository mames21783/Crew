import Link from "next/link";
import { redirect } from "next/navigation";
import { brand } from "@/config/brand";
import { loginMethods } from "@/lib/env";
import { getT } from "@/lib/i18n";
import { safeNext } from "@/lib/next-path";
import { createClient } from "@/lib/supabase/server";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ListenButton } from "@/components/ListenButton";
import { LinkError } from "./LinkError";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, deleted, next: asked } = await searchParams;
  const next = safeNext(asked);
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) redirect(next ?? "/home");

  const { lang, t } = await getT();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-[max(env(safe-area-inset-top),2.5rem)] pb-10">
      <div className="flex items-center justify-between">
        <span className="text-2xl font-extrabold tracking-tight text-brand">{brand.name}</span>
        <LanguageSwitch lang={lang} />
      </div>
      <p className="mt-2 text-gray-600">{brand.tagline[lang]}</p>

      {deleted === "1" && (
        <p role="status" data-testid="login-deleted" className="mt-6 rounded-xl bg-brand-light px-4 py-3 text-sm font-medium text-brand-dark">{t.deleteDone}</p>
      )}

      <div className="card mt-8">
        <h1 className="text-xl font-bold">{t.loginTitle}</h1>
        <p className="mt-1 text-sm text-gray-600">{next ? t.loginThenLink : t.loginIntro}</p>
        {next && <p className="mt-2 rounded-xl bg-brand-light px-3 py-2 text-sm text-brand-dark" data-testid="login-icon-hint">📱 {t.loginIconHint}</p>}
        <div className="mt-3">
          <ListenButton small sentences={next ? [t.loginThenLink, t.loginIconHint, t.loginListen] : [t.loginListen]} lang={lang} label={t.listen} stopLabel={t.listenStop} />
        </div>
        <LinkError
          initial={error === "browser" ? t.linkOtherBrowser : error === "link" ? t.linkFailed
            : error === "demo" ? t.demoFailed : error === "demo-busy" ? t.demoBusy : null}
          linkFailed={t.linkFailed}
        />
        <LoginForm t={t} methods={loginMethods} next={next} />
      </div>

      <div className="mt-6 flex justify-center gap-4 text-sm text-gray-500">
        <Link href="/privacy" className="underline">{t.privacyLink}</Link>
        <Link href="/terms" className="underline">{t.termsLink}</Link>
      </div>

      {/* Legal name on the public front page: Meta business verification checks
          that the website shows the company's exact legal name. */}
      <p className="mt-4 text-center text-xs text-gray-400">
        © {new Date().getFullYear()} {brand.company} · {brand.name}
        {brand.contactEmail ? (
          <>
            {" · "}
            <a href={`mailto:${brand.contactEmail}`} className="underline">
              {brand.contactEmail}
            </a>
          </>
        ) : null}
      </p>
    </main>
  );
}
